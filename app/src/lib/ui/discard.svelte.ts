class Discard {
  answer: ((discard: boolean) => void) | undefined = $state.raw();

  ask(): Promise<boolean> {
    this.answer?.(false);
    return new Promise((resolve) => (this.answer = resolve));
  }

  settle(discard: boolean): void {
    this.answer?.(discard);
    this.answer = undefined;
  }
}

export const discard = new Discard();
