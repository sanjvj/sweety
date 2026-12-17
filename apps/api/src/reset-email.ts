// Standalone email clients cannot load the app theme. Keep its light tokens here.
const colors = { ink: '#09090b', accent: '#bd2339', paper: '#ffffff', muted: '#505663' };

// The caller supplies the validated HTTPS origin and a generated hex token.
export function resetMessage(origin: string, token: string) {
  const link = new URL('/#reset=' + token, origin).href;
  const subject = 'Reset your Sweety password';
  const expiry = 'This link expires in 15 minutes and can be used once.';
  const ignore = 'If you didn’t request a reset, you can ignore this email.';
  return {
    subject,
    text: [subject, link, expiry, ignore].join('\n\n'),
    html: `<!doctype html><html lang="en"><body style="background:${colors.paper};color:${colors.ink};font:16px/1.55 Arial,sans-serif">
      <main style="max-width:480px;margin:32px auto;padding:20px">
        <strong style="color:${colors.accent};font-size:22px">Sweety</strong>
        <h1 style="font-size:26px;line-height:1.2">Choose a new password</h1>
        <p>${expiry}</p>
        <p style="margin:28px 0"><a href="${link}" style="display:inline-block;padding:12px 22px;border-radius:12px;background:${colors.accent};color:${colors.paper};text-decoration:none;font-weight:bold">Reset password</a></p>
        <p style="color:${colors.muted}">${ignore}</p>
      </main></body></html>`,
  };
}
