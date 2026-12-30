import { BD_PHONE_REGEX } from '@/lib/format'

// The message that appears in the rider's WhatsApp after scanning. Edit the text here.
function riderMessage(customerName: string, orderNumber: string, storeName: string) {
  return `Hello ${customerName}, I am the delivery rider from ${storeName}. I am bringing your order ${orderNumber}. Please share your location.`
}

/** WhatsApp link to the customer, or null if the phone number is not a valid BD mobile number. */
export function riderWhatsAppUrl(phone: string, customerName: string, orderNumber: string, storeName: string) {
  if (!BD_PHONE_REGEX.test(phone)) return null
  return `https://wa.me/88${phone}?text=${encodeURIComponent(riderMessage(customerName.trim(), orderNumber, storeName))}`
}
