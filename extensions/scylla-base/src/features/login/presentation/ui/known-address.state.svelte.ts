/**
 * The address that the sign-in page can fill in: the server confirmed it, or the person sent it in
 * a form. It lives in the memory of the tab only: never in the URL, the history, the storage of the
 * browser or a log. A page load forgets it.
 */
class KnownAddressState {
  #value = $state<string>();

  get value(): string | undefined {
    return this.#value;
  }

  /** The newest address wins. No address (a server that does not tell it) changes nothing. */
  remember = (email: string | undefined): void => {
    this.#value = email?.trim() || this.#value;
  };

  forget = (): void => {
    this.#value = undefined;
  };
}

/** One object for the app: the page that learns the address is not the one that shows it. */
export const knownAddress = new KnownAddressState();
