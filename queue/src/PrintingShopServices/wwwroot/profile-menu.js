(() => {
  const getItems = menu => Array.from(
    menu?.querySelectorAll('.profile-popover__item:not([disabled])') ?? []
  );

  const closeMenu = (menu, restoreFocus) => {
    const trigger = menu.querySelector('.profile-trigger');
    const popover = menu.querySelector('.profile-popover');
    menu.classList.remove('is-open');
    if (popover) popover.hidden = true;
    if (trigger) trigger.setAttribute('aria-expanded', 'false');
    if (restoreFocus && trigger) trigger.focus();
  };

  document.addEventListener('click', event => {
    document.querySelectorAll('.profile-menu.is-open').forEach(menu => {
      const clickedItem = event.target.closest?.('.profile-popover__item');
      if (!menu.contains(event.target) || clickedItem) {
        closeMenu(menu, false);
      }
    });
  });

  document.addEventListener('keydown', event => {
    const openMenu = event.target.closest?.('.profile-menu.is-open');
    if (!openMenu) return;

    const items = getItems(openMenu);
    if (items.length === 0) return;

    const currentIndex = items.indexOf(document.activeElement);

    switch (event.key) {
      case 'Escape':
        event.preventDefault();
        closeMenu(openMenu, true);
        break;
      case 'ArrowDown':
        event.preventDefault();
        items[currentIndex < 0 ? 0 : (currentIndex + 1) % items.length].focus();
        break;
      case 'ArrowUp':
        event.preventDefault();
        items[currentIndex < 0 ? items.length - 1 : (currentIndex - 1 + items.length) % items.length].focus();
        break;
      case 'Home':
        event.preventDefault();
        items[0].focus();
        break;
      case 'End':
        event.preventDefault();
        items[items.length - 1].focus();
        break;
      case 'Tab':
        closeMenu(openMenu, true);
        break;
    }
  });

  window.printingShopProfileMenu = {
    toggle(button) {
      const menu = button.closest('.profile-menu');
      const popover = menu?.querySelector('.profile-popover');
      if (!menu || !popover) return;

      const isOpen = !menu.classList.contains('is-open');
      menu.classList.toggle('is-open', isOpen);
      popover.hidden = !isOpen;
      button.setAttribute('aria-expanded', String(isOpen));

      if (isOpen) {
        window.requestAnimationFrame(() => {
          getItems(menu)[0]?.focus();
        });
      }
    }
  };
})();
