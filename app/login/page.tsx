import { redirect } from 'next/navigation';

// Авторизацію навмисно вимкнено: вхід не потрібен, одразу до звітів.
export default function LoginPage() {
  redirect('/reports');
}
