import type { MailConfig } from '../../../src/mail/mail.config.js';

// Shared by the MailService unit specs (mail.service, mail.service.send-email, mail.service.send-email-template).

export const enabledConfig: MailConfig = Object.freeze({
  enabled: true,
  from: 'no-reply@ward.local',
  transport: Object.freeze({
    host: 'smtp.example.com',
    port: 587,
    secure: false,
    requireTLS: true,
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 10000,
  }),
  method: 'native',
});

export const disabledConfig: MailConfig = Object.freeze({
  enabled: false,
  from: '',
  transport: null,
  method: 'native',
});

export const validParams = {
  to: 'user@example.com',
  subject: 'Subject line',
  body: 'PLAIN_BODY_SECRET',
  html: '<p>HTML_BODY_SECRET</p>',
};

export const templates = Object.freeze({
  welcome: Object.freeze({
    subject: 'Hi {{name}}',
    text: 'Body {{name}} PLAIN_BODY_SECRET',
    html: '<p>{{name}} HTML_BODY_SECRET</p>',
  }),
});

export const templateParams = {
  to: 'user@example.com',
  template: 'welcome',
  variables: { name: 'Sam' },
};
