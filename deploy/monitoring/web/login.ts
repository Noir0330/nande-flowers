const form = document.querySelector<HTMLFormElement>('#login-form')!;
const password = document.querySelector<HTMLInputElement>('#password')!;
const toggle = document.querySelector<HTMLButtonElement>('#toggle-password')!;
const submit = document.querySelector<HTMLButtonElement>('#sign-in')!;
const error = document.querySelector<HTMLParagraphElement>('#form-error')!;
const notice = document.querySelector<HTMLDivElement>('#notice')!;
const reason = new URLSearchParams(location.search).get('reason');
if (reason === 'signed-out' || reason === 'expired') {
  notice.textContent = reason === 'signed-out' ? 'You have signed out.' : 'Your session ended. Sign in to continue.';
  notice.hidden = false;
}
toggle.addEventListener('click', () => {
  const show = password.type === 'password';
  password.type = show ? 'text' : 'password';
  toggle.textContent = show ? 'Hide' : 'Show';
  toggle.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
  toggle.setAttribute('aria-pressed', String(show));
});
form.addEventListener('submit', async event => {
  event.preventDefault(); error.hidden = true; submit.disabled = true;
  submit.querySelector('span')!.textContent = 'Signing in…';
  try {
    const response = await fetch('/auth/login', {method: 'POST', headers: {'Content-Type': 'application/json'}, credentials: 'same-origin', body: JSON.stringify({username: (form.elements.namedItem('username') as HTMLInputElement).value, password: password.value})});
    let result; try { result = await response.json(); } catch { result = {}; }
    if (!response.ok) throw new Error(result.error || (response.status === 429 ? 'Too many attempts. Please wait before trying again.' : 'Sign-in is unavailable. Please try again.'));
    password.value = ''; location.replace('/');
  } catch (failure) {
    const message = failure instanceof Error ? failure.message : 'Sign-in could not finish.';
    error.textContent = message === 'Failed to fetch' ? 'Connection interrupted. Check your connection and try again.' : message;
    error.hidden = false; error.focus(); submit.disabled = false; submit.querySelector('span')!.textContent = 'Sign in';
  }
});

export {};
