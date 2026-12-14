import * as React from 'npm:react@18.3.1'
import {
  Body, Button, Container, Head, Heading, Html, Preview, Section, Text,
} from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.ts'
import {
  PUBLIC_BASE_URL, SITE_NAME, brand, button, container, dataBox, dataLabel,
  dataRow, footer, h1, header, main, text,
} from './_brand.ts'

interface Props {
  claimId?: string
  invoiceNumber?: string
  firstName?: string
  lastName?: string
  licensePlate?: string
  employeeName?: string
  appointmentDate?: string
  appointmentTime?: string
  chatUrl?: string
}

const ChatAppointmentCustomerConfirmationEmail = ({
  invoiceNumber, firstName, lastName, licensePlate, employeeName, appointmentDate, appointmentTime, chatUrl,
}: Props) => (
  <Html lang="nl" dir="ltr">
    <Head />
    <Preview>Uw chat-afspraak is bevestigd</Preview>
    <Body style={main}>
      <Container style={container}>
        <Section style={header}>
          <Text style={brand}>VOORBEELD — BEVESTIGING</Text>
        </Section>
        <Heading style={h1}>Uw chat-afspraak is ingepland</Heading>
        <Text style={text}>
          Beste {firstName ?? ''} {lastName ?? ''}, hierbij bevestigen wij uw
          chat-afspraak met onze medewerker.
        </Text>
        <Section style={dataBox}>
          <Text style={dataRow}><span style={dataLabel}>Datum: </span><strong>{appointmentDate ?? '—'}</strong></Text>
          <Text style={dataRow}><span style={dataLabel}>Tijd: </span><strong>{appointmentTime ?? '—'}</strong></Text>
          <Text style={dataRow}><span style={dataLabel}>Medewerker: </span>{employeeName ?? '—'}</Text>
          <Text style={dataRow}><span style={dataLabel}>Factuurnummer: </span>{invoiceNumber ?? '—'}</Text>
          <Text style={dataRow}><span style={dataLabel}>Kenteken: </span>{licensePlate ?? '—'}</Text>
        </Section>
        <Text style={text}>
          Op het afgesproken moment kunt u de chat openen via onderstaande knop.
          Bewaar deze e-mail zodat u de chatlink makkelijk kunt terugvinden.
        </Text>
        {chatUrl ? <Button href={chatUrl} style={button}>Chat openen</Button> : null}
        <Text style={footer}>{SITE_NAME}</Text>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: ChatAppointmentCustomerConfirmationEmail,
  subject: (d: Record<string, any>) =>
    `Uw chat-afspraak is bevestigd — ${d.appointmentDate ?? ''} ${d.appointmentTime ?? ''}`,
  displayName: 'Klant — chat-afspraak bevestigd',
  previewData: {
    claimId: '00000000-0000-0000-0000-000000000000',
    invoiceNumber: 'F-12345', firstName: 'Jan', lastName: 'de Vries',
    licensePlate: '12-ABC-3', employeeName: 'Medewerker Twee',
    appointmentDate: '02-05-2026', appointmentTime: '11:30',
    chatUrl: `${PUBLIC_BASE_URL}/claim/chat?appointment=voorbeeld&inv=F-12345&plate=12-ABC-3`,
  },
} satisfies TemplateEntry
