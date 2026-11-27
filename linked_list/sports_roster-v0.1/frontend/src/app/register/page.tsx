'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AuthCard } from '@/components/auth/auth_card';
import { PlayerForm } from '@/components/players/player_form';
import { use_auth } from '@/state/auth_context';
import { use_toast } from '@/state/toast_context';

export default function RegisterPage() {
  const { register } = use_auth();
  const router = useRouter();
  const toast = use_toast();
  return (
    <AuthCard title="Create Account" subtitle="Tell us about yourself, then apply to a team." wide footer={<>Already registered? <Link href="/login">Sign In</Link></>}>
      <PlayerForm
        mode="register"
        submit_label="Create Account"
        on_submit={async (payload) => {
          await register(payload);
          toast.success('Account created. Apply to a team to get started.');
          router.replace('/teams');
        }}
      />
    </AuthCard>
  );
}
