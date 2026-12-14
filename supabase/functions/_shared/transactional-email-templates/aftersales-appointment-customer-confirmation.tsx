import * as React from 'npm:react@18.3.1'
import {
  Body, Container, Head, Heading, Html, Preview, Section, Text,
} from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.ts'
import {
  SITE_NAME, brand, container, dataBox, dataLabel,
  dataRow, footer, h1, header, main, text,
} from './_brand.ts'

interface Props {
  invoiceNumber?: string
  firstName?: string
  lastName?: string
  licensePlate?: string
  employeeName?: string
  appointmentDate?: string
  appointmentTime?: string
  location?: string
}

const AftersalesAppointmentCustomerConfirmationEmail = ({
  invoiceNumber, firstName, lastName, licensePlate, employeeName, appointmentDate, appointmentTime, location,
}: Props) => (
  <Html lang="nl" dir="ltr">
    <Head />
    <Preview>Uw aftersales-afspraak is bevestigd</Preview>
    <Body style={main}>
      <Container style={container}>
        <Section style={header}>
          <Text style={brand}>{SITE_NAME.toUpperCase()}</Text>
        </Section>
        <Heading style={h1}>Uw aftersales-afspraak is bevestigd</Heading>
        <Text style={text}>
          Beste {firstName ?? ''} {lastName ?? ''}, hierbij bevestigen wij uw aftersales-afspraak.
        </Text>
        <Section style={dataBox}>
          <Text style={dataRow}><span style={dataLabel}>Datum: </span><strong>{appointmentDate ?? '-'}</strong></Text>
          <Text style={dataRow}><span style={dataLabel}>Tijd: </span><strong>{appointmentTime ?? '-'}</strong></Text>
          <Text style={dataRow}><span style={dataLabel}>Locatie: </span>{location ?? '-'}</Text>
          <Text style={dataRow}><span style={dataLabel}>Medewerker: </span>{employeeName ?? '-'}</Text>
          <Text style={dataRow}><span style={dataLabel}>Factuurnummer: </span>{invoiceNumber ?? '-'}</Text>
          <Text style={dataRow}><span style={dataLabel}>Kenteken: </span>{licensePlate ?? '-'}</Text>
        </Section>
        <Text style={text}>
          Neem deze bevestiging mee als referentie. Mocht u verhinderd zijn, neem dan tijdig contact met ons op.
        </Text>
        <Text style={text}>
          Met vriendelijke groet,<br />
          Team {SITE_NAME}
        </Text>
        <Text style={footer}>{SITE_NAME}</Text>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: AftersalesAppointmentCustomerConfirmationEmail,
  subject: (d: Record<string, any>) =>
    `Uw aftersales-afspraak is bevestigd — ${d.appointmentDate ?? ''} ${d.appointmentTime ?? ''}`,
  displayName: 'Klant — aftersales-afspraak bevestigd',
  previewData: {
    invoiceNumber: 'F-12345',
    firstName: 'Jan',
    lastName: 'de Vries',
    licensePlate: '12-ABC-3',
    employeeName: 'Medewerker Twee',
    appointmentDate: '02-05-2026',
    appointmentTime: '11:30',
    location: 'VOORBEELD Aftersales, Voorbeeldstraat 1, 1234 AB Voorbeeldstad',
  },
} satisfies TemplateEntry
