import { contacts } from './kapitalya-contact-footer.js';

const contact = contacts()[0];
for (const link of document.querySelectorAll('[data-work-contact]')) {
    const telephone = link.dataset.workContact === 'tel';
    link.setAttribute('href', telephone ? contact.tel : contact.whatsapp);
    link.setAttribute('aria-label', `${telephone ? 'Llamar a' : 'WhatsApp de'} ${contact.label}: ${contact.display}`);
    const number = link.querySelector('[data-contact-number]');
    if (number) number.textContent = `${contact.label}: ${contact.display}`;
}
