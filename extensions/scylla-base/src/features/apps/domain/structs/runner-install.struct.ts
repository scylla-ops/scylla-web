/** The container runtime of a new runner. `auto` lets the runner find Docker or Podman. */
export type ContainerRuntime = 'auto' | 'docker' | 'podman' | 'none';

/** The ways to install a runner that the install step shows. */
export type InstallWay = 'linux' | 'macos' | 'windows' | 'docker';

/** The run options of a new runner. */
export interface InstallOptions {
  /** The jobs that the runner runs at once, from 1. */
  capacity: number;
  containerRuntime: ContainerRuntime;
  /** Docker only: the runner runs container steps with the Docker of the machine. */
  dockerContainers: boolean;
}

export const DEFAULT_INSTALL_OPTIONS: InstallOptions = {
  capacity: 1,
  containerRuntime: 'auto',
  dockerContainers: false,
};

/** What the server tells about itself, and about a runner that it can use. */
export interface ServerInfo {
  /** The edition of the server, as it reports it: `community` or `enterprise`. */
  edition: string;
  /** The version text of the build of the server, for example `0.7.0-rc.1+240da00`. */
  version: string;
  /** The image of the runner, with its tag. */
  runnerImage: string;
  /** The runner protocols that the server takes. `null` for a server that does not tell them. */
  runnerProtocol: { min: number; current: number } | null;
}

/** The image of the runner until the answer of the server comes. */
export const RUNNER_IMAGE = 'ghcr.io/scylla-ops/scylla-runner';

const RELEASES = 'https://github.com/scylla-ops/scylla-ce/releases';

/**
 * The release of a version text: a build that is not a release adds its commit as build
 * metadata (`0.7.0-rc.1+240da00`, `0.7.0-rc.1+dev`), and downloads the binaries of its release.
 */
export const releaseOf = (version: string): string => version.split('+')[0] ?? version;

/** The page of the downloads of `version`. */
export const releaseUrl = (version: string | undefined): string =>
  version ? `${RELEASES}/tag/v${releaseOf(version)}` : RELEASES;

/** The part of the README that tells how to build the runner from source. */
export const SOURCE_URL = 'https://github.com/scylla-ops/scylla-ce#run-an-runner';

const LOOPBACK = new Set(['localhost', '127.0.0.1', '[::1]', '0.0.0.0']);

const withoutSlash = (server: string): string => server.replace(/\/+$/, '');

/** The address only reaches this machine. In a container, it is the container itself. */
export const isLoopback = (server: string): boolean =>
  URL.canParse(server) && LOOPBACK.has(new URL(server).hostname);

const addressInContainer = (server: string): string => {
  if (!isLoopback(server)) return server;
  const url = new URL(server);
  url.hostname = 'host.docker.internal';
  return withoutSlash(url.href);
};

const DOCKER_START = 'docker run -d --name scylla-runner --restart unless-stopped';

/**
 * The folder where the image of the runner keeps its key and its work. The image keeps the name of
 * this folder from the time of the agent (`docker/runner.Dockerfile` of the server). A volume on
 * another path stays empty, and the next container starts with no key.
 */
const IMAGE_DATA_DIR = '/var/lib/scylla-agent';

/** The image runs one job at a time with no option. */
const dockerCapacity = (capacity: number): string =>
  capacity === 1 ? '' : ` -e SCYLLA_RUNNER_CAPACITY=${capacity}`;

const dockerCommand = (
  base: string,
  code: string,
  image: string,
  { capacity, dockerContainers }: InstallOptions,
): string => {
  const capacityOption = dockerCapacity(capacity);
  if (!dockerContainers) {
    const join = `-e SCYLLA_URL=${addressInContainer(base)} -e SCYLLA_JOIN_CODE=${code}`;
    return `${DOCKER_START} ${join}${capacityOption} -v scylla-runner:${IMAGE_DATA_DIR} ${image}`;
  }
  const network = isLoopback(base) ? ' --network host' : '';
  const group = '--group-add "$(stat -c %g /var/run/docker.sock)"';
  const join = `-e SCYLLA_URL=${base} -e SCYLLA_JOIN_CODE=${code}`;
  const socket = '-v /var/run/docker.sock:/var/run/docker.sock';
  return (
    `sudo install -d -o 10001 -g 10001 -m 700 ${IMAGE_DATA_DIR}\n` +
    `${DOCKER_START}${network} ${group} ${join}${capacityOption} ` +
    `-e SCYLLA_RUNNER_CONTAINER_RUNTIME=docker ${socket} ` +
    `-v ${IMAGE_DATA_DIR}:${IMAGE_DATA_DIR} ${image}`
  );
};

/** The commands that install a runner with a join code, for each way, and by hand. */
export type InstallCommands = Record<InstallWay, string> & {
  /** `scylla-runner join` then `scylla-runner run`, one per line. */
  manual: string;
};

/** Returns the commands that install a runner of `server` with a join code. */
export const installCommands = (
  server: string,
  code: string,
  image: string,
  options: InstallOptions,
): InstallCommands => {
  const { capacity, containerRuntime } = options;
  const base = withoutSlash(server);
  const runtime = containerRuntime === 'auto' ? null : containerRuntime;
  const unixOptions = [
    capacity === 1 ? '' : ` --capacity ${capacity}`,
    runtime ? ` --container-runtime ${runtime}` : '',
  ].join('');
  const windowsOptions = [
    capacity === 1 ? '' : ` -Capacity ${capacity}`,
    runtime ? ` -ContainerRuntime ${runtime}` : '',
  ].join('');
  const unix = `curl -fsSL ${base}/install.sh | sh -s -- ${code} --url ${base}${unixOptions}`;
  const runOptions = runtime ? ` --container-runtime ${runtime}` : '';
  return {
    linux: unix,
    macos: unix,
    windows: `& ([scriptblock]::Create((irm ${base}/install.ps1))) -JoinCode ${code} -Url ${base}${windowsOptions}`,
    docker: dockerCommand(base, code, image, options),
    manual: `scylla-runner join ${base} ${code}\nscylla-runner run --capacity ${capacity}${runOptions}`,
  };
};

const scriptCommand = (
  server: string,
  os: string,
  action: 'update' | 'uninstall',
): string | null => {
  const base = withoutSlash(server);
  if (os === 'linux' || os === 'macos')
    return `curl -fsSL ${base}/install.sh | sh -s -- --${action}`;
  if (os !== 'windows') return null;
  const flag = action === 'update' ? '-Update' : '-Uninstall';
  return `& ([scriptblock]::Create((irm ${base}/install.ps1))) ${flag}`;
};

/** The command that replaces the binary of a runner on `os`, or `null` with no script for it. */
export const updateCommand = (server: string, os: string): string | null =>
  scriptCommand(server, os, 'update');

/** The command that removes a runner from `os`, or `null` with no script for it. */
export const uninstallCommand = (server: string, os: string): string | null =>
  scriptCommand(server, os, 'uninstall');

/**
 * Replaces the container of a runner. The volume keeps its key. `capacity` is the number of the
 * machine: another one replaces the number that the admins chose.
 */
export const dockerUpdateCommand = (image: string, capacity: number): string =>
  `docker rm -f scylla-runner\n${DOCKER_START}${dockerCapacity(capacity)} -v scylla-runner:${IMAGE_DATA_DIR} ${image}`;

export const DOCKER_UNINSTALL_COMMAND =
  'docker rm -f scylla-runner\ndocker volume rm scylla-runner';

/**
 * The command that shows the logs of a runner, for each way. On Windows, the logs of the runner of
 * the user, or the logs of the service when the user has no runner.
 */
export const LOG_COMMANDS: Record<InstallWay, string> = {
  linux: 'journalctl -u scylla-runner -f',
  macos: 'tail -f ~/.scylla-runner/runner.log',
  windows:
    '$log = "$env:LOCALAPPDATA\\scylla-runner\\runner.log"\n' +
    'if (-not (Test-Path $log)) { $log = "$env:ProgramData\\scylla-runner\\runner.$(Get-Date -Format yyyy-MM-dd).log" }\n' +
    'Get-Content -Wait $log',
  docker: 'docker logs -f scylla-runner',
};

/** The seconds before the end of a join code at `now`, from 0. */
export const secondsLeft = (expiresAt: string, now: Date): number =>
  Math.max(0, Math.floor((Date.parse(expiresAt) - now.getTime()) / 1000));

/** `14:21` for 861 seconds. */
export const formatCountdown = (seconds: number): string =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
