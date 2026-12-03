import 'svelte/elements';

declare module 'svelte/elements' {
  interface HTMLAttributes<T> {
    focusgroup?: string | null;
    focusgroupstart?: '' | boolean | null;
    oncommand?: ((event: Event & { readonly command?: string; currentTarget: EventTarget & T }) => unknown) | null;
  }

  interface HTMLInputAttributes {
    switch?: boolean | null;
  }
}
