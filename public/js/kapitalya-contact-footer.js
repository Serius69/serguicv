// D148: commercial contact only. Splitting reduces raw-HTML exposure, not JS scraping.
export function contacts() {
  return [
    ['Contacto comercial', ['591', '640', '12326']],
  ].map(([label, parts]) => {
    const digits = parts.join('')
    return { label, display: `+${parts[0]} ${parts[1]}${parts[2]}`, tel: `tel:+${digits}`, whatsapp: `https://wa.me/${digits}`, telephone: `+${digits}` }
  })
}

export function contactText() {
  return contacts().map(c => `${c.label}: ${c.display}\n${c.tel}\nWhatsApp: ${c.whatsapp}`).join('\n\n')
}

export function emailContactHtml() {
  const entities = value => [...value].map(c => `&#${c.codePointAt(0)};`).join('')
  return contacts().map(c => `<p>${entities(c.label)}: <a href="${entities(c.tel)}">${entities(c.display)}</a> · <a href="${entities(c.whatsapp)}">${entities(`WhatsApp de ${c.label}`)}</a></p>`).join('')
}

function admittedLinks(links) {
  return links.map(link => {
    if (typeof link.label !== 'string' || !link.label.trim() || typeof link.href !== 'string' || !/^(?:\/(?!\/)|https:\/\/)/.test(link.href) || /[\u0000-\u0020\\]/.test(link.href)) {
      throw new TypeError('Footer links require a label and an existing relative or HTTPS destination')
    }
    return link
  })
}

export function mountFooter(host, { brand = 'Kapitalya', products = [], legal = [], social = [], year = new Date().getFullYear(), nonce } = {}) {
  const groups = [
    ['Productos', admittedLinks(products)],
    ['Legales', admittedLinks(legal.map(link => ({ ...link, draft: true })))],
    ['Redes', admittedLinks(social)],
  ]
  const doc = host.ownerDocument
  const element = (tag, text) => {
    const node = doc.createElement(tag)
    if (text !== undefined) node.textContent = text
    return node
  }
  const footer = element('footer')
  footer.className = 'kds-footer'
  footer.append(element('p', brand))
  const nav = element('nav')
  nav.setAttribute('aria-label', 'Información y contacto')
  for (const [label, links] of groups) {
    const section = element('section')
    section.append(element('h2', label))
    if (!links.length) section.append(element('p', label === 'Legales' ? 'Borrador preliminar · enlace pendiente' : 'Por vincular'))
    const list = element('ul')
    for (const link of links) {
      const item = element('li')
      const anchor = element('a', link.label + (link.draft ? ' · Borrador preliminar' : ''))
      anchor.setAttribute('href', link.href)
      item.append(anchor)
      list.append(item)
    }
    section.append(list)
    nav.append(section)
  }
  const contactSection = element('section')
  contactSection.append(element('h2', 'Contacto'))
  for (const contact of contacts()) {
    const block = element('p')
    block.append(element('span', contact.label))
    const phone = element('a', contact.display)
    phone.setAttribute('href', contact.tel)
    phone.setAttribute('aria-label', `Llamar a ${contact.label}: ${contact.display}`)
    const whatsapp = element('a', 'WhatsApp')
    whatsapp.setAttribute('href', contact.whatsapp)
    whatsapp.setAttribute('aria-label', `WhatsApp de ${contact.label}`)
    block.append(phone, whatsapp)
    contactSection.append(block)
  }
  nav.append(contactSection)
  footer.append(nav, element('p', `© ${year} ${brand}`))
  // Create structured data only on the client; never serialize contacts into SSR props.
  const schema = element('script')
  schema.type = 'application/ld+json'
  if (nonce) schema.nonce = nonce
  schema.textContent = JSON.stringify({ '@context': 'https://schema.org', '@type': 'Organization', name: brand, contactPoint: contacts().map(c => ({ '@type': 'ContactPoint', telephone: c.telephone, contactType: c.label, url: c.whatsapp })) })
  footer.append(schema)
  host.replaceChildren(footer)
  return () => footer.remove()
}
