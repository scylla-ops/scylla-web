import {
  DOCKER_UNINSTALL_COMMAND,
  uninstallCommand,
} from '@base/features/apps/domain/structs/agent-install.struct.ts';

/** The server that the install scripts come from. */
export const scriptServer = (): string => import.meta.env.VITE_API_URL || window.location.origin;

/**
 * The commands that remove an agent from the machine of `os`. A Docker agent reports linux: Linux
 * also has the Docker command. `script` is null with no script for `os`.
 */
export const uninstallCommands = (
  os: string | undefined,
): { script: string | null; docker: string | null } => {
  const script = os ? uninstallCommand(scriptServer(), os) : null;
  return { script, docker: script && os === 'linux' ? DOCKER_UNINSTALL_COMMAND : null };
};
