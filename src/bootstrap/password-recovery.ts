import type { Core } from '@strapi/strapi';

/** Only explicit operator configuration changes the CMS's recovery email settings. */
export async function configurePasswordRecovery(strapi: Core.Strapi) {
  const configuredUrl = process.env.PASSWORD_RESET_URL?.trim();
  const from = process.env.EMAIL_FROM?.trim();
  const replyTo = process.env.EMAIL_REPLY_TO?.trim();
  if (!configuredUrl && !from) return;

  if (from && !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]{2,}$/.test(from)) throw new Error('EMAIL_FROM must be a valid sender email address.');
  if (replyTo && !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]{2,}$/.test(replyTo)) throw new Error('EMAIL_REPLY_TO must be a valid email address.');

  const store = strapi.store({ type: 'plugin', name: 'users-permissions' });
  if (configuredUrl) {
    const url = new URL(configuredUrl);
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
    if ((url.protocol !== 'https:' && !(local && url.protocol === 'http:')) || url.username || url.password || url.search || url.hash) {
      throw new Error('PASSWORD_RESET_URL must be an HTTPS page URL without credentials, query or fragment (HTTP is allowed on localhost).');
    }
    const advanced = await store.get({ key: 'advanced' }) as Record<string, unknown> | null;
    if (advanced?.email_reset_password !== url.href) {
      await store.set({ key: 'advanced', value: { ...advanced, email_reset_password: url.href } });
    }
  }

  type EmailTemplate = {
    options?: Record<string, unknown> & {
      from?: { email?: string; name?: string };
      response_email?: string;
      object?: string;
      message?: string;
    };
  };
  const settings = (await store.get({ key: 'email' })) as Record<string, EmailTemplate> | null;
  if (!settings) return;

  const nextSettings: Record<string, EmailTemplate> = { ...settings };
  let changed = false;

  const rawFromName = process.env.EMAIL_FROM_NAME?.replace(/[\r\n<>]/g, '').trim();
  const fromName = rawFromName || 'Agrishodh';

  const applySender = (template?: EmailTemplate): EmailTemplate | undefined => {
    if (!template?.options || !from) return template;
    const options = {
      ...template.options,
      from: { email: from, name: fromName },
      response_email: replyTo || from,
    };
    if (JSON.stringify(template.options) !== JSON.stringify(options)) {
      changed = true;
      return { ...template, options };
    }
    return template;
  };

  let reset = nextSettings.reset_password;
  if (reset?.options) {
    const isDefaultObject = reset.options.object === 'Reset password';
    const isDefaultMessage =
      typeof reset.options.message === 'string' &&
      reset.options.message.includes('We heard that you lost your password.');
    if (isDefaultObject || isDefaultMessage) {
      const brandedOptions = {
        ...reset.options,
        ...(isDefaultObject ? { object: 'Reset your Agrishodh password' } : {}),
        ...(isDefaultMessage
          ? {
              message: `<p>We received a request to reset your Agrishodh account password.</p>\n\n<p>Use the link below to choose a new password:</p>\n<p><a href="<%= URL %>?code=<%= TOKEN %>"><%= URL %>?code=<%= TOKEN %></a></p>\n\n<p>If you did not request this, you can safely ignore this email.</p>`,
            }
          : {}),
      };
      reset = { ...reset, options: brandedOptions };
      changed = true;
    }
    nextSettings.reset_password = applySender(reset)!;
  }

  if (nextSettings.email_confirmation?.options && from) {
    nextSettings.email_confirmation = applySender(nextSettings.email_confirmation)!;
  }

  if (changed) {
    await store.set({ key: 'email', value: nextSettings });
  }
}
