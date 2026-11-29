'use client';

import { Button } from './button';
import { Modal } from './modal';

export function PasswordHelpDialog({ open, on_close }: { open: boolean; on_close: () => void }) {
  return (
    <Modal open={open} title="Password Rules" on_close={on_close} size="sm" footer={<Button variant="primary" onClick={on_close}>Got It</Button>}>
      <ul className="rule_list">
        <li>Use 8 to 100 characters</li>
        <li>Include at least one letter</li>
        <li>Include at least one number</li>
      </ul>
    </Modal>
  );
}
