let open_count = 0;

const root = () => (typeof document === 'undefined' ? null : document.getElementById('app_root'));

export const push_modal = () => {
  open_count += 1;
  root()?.setAttribute('inert', '');
  document.documentElement.classList.add('modal_open');
};

export const pop_modal = () => {
  open_count = Math.max(0, open_count - 1);
  if (open_count === 0) {
    root()?.removeAttribute('inert');
    document.documentElement.classList.remove('modal_open');
  }
};
