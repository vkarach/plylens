import 'svelte/elements';

declare module 'svelte/elements' {
  interface HTMLAttributes<T> {
    focusgroup?: string | null;
    focusgroupstart?: '' | boolean | null;
  }

  interface HTMLInputAttributes {
    switch?: boolean | null;
  }
}
