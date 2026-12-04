import type { NextRequest } from 'next/server';

// Авторизацію навмисно вимкнено за запитом користувача: доступ має бути відкритим.
export function requireApiSession(_req: NextRequest): null {
  void _req;
  return null;
}
