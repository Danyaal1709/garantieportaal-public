import * as React from 'npm:react@18.3.1'
import {
  Body, Button, Container, Head, Heading, Html, Preview, Section, Text,
} from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.ts'
import {
  PUBLIC_BASE_URL, SITE_NAME, brand, button, container, dataBox, dataLabel, dataRow,
  footer, h1, header, main, text,
} from './_brand.ts'

interface Props {
  firstName?: string
  invoiceNumber?: string
  employeeName?: string
  appointmentDate?: string
  appointmentTime?: string
  chatUrl?: string
}

const ChatReminderCustomerEmail = ({
  firstName, invoiceNumber, employeeName, appointmentDate, appointmentTime, chatUrl,
}: Props) => (
  <Html lang="nl" dir="ltr">
    <Head />
    <Preview>Uw chat-afspraak begint over 10 minuten</Preview>
    <Body style={main}>
      <Container style={container}>
        <Section style={header}>
          <Text style={brand}>{SITE_NAME.toUpperCase()}</Text>
        </Section>
        <Heading style={h1}>Uw chat-afspraak begint bijna</Heading>
        <Text style={text}>
          Beste {firstName ?? 'klant'}, uw chat-afspraak met uw claim behandelaar
          {employeeName ? ` ${employeeName}` : ''} begint over ongeveer 10 minuten.
        </Text>
        <Section style={dataBox}>
          <Text style={dataRow}><span style={dataLabel}>Datum: </span><strong>{appointmentDate ?? '—'}</strong></Text>
          <Text style={dataRow}><span style={dataLabel}>Tijd: </span><strong>{appointmentTime ?? '—'}</strong></Text>
          <Text style={dataRow}><span style={dataLabel}>Factuurnummer: </span>{invoiceNumber ?? '—'}</Text>
        </Section>
        <Button href={chatUrl ?? '#'} style={button}>Chat openen</Button>
        <Text style={footer}>{SITE_NAME}</Text>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: ChatReminderCustomerEmail,
  subject: 'Uw chat-afspraak begint over 10 minuten',
  displayName: 'Klant — chat-herinnering (10 min)',
  previewData: {
    firstName: 'Jan', invoiceNumber: 'F-12345', employeeName: 'Medewerker Twee',
    appointmentDate: 'donderdag 1 mei 2026', appointmentTime: '11:30',
    chatUrl: `${PUBLIC_BASE_URL}/claim/chat`,
  },
} satisfies TemplateEntry
