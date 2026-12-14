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
  firstName?: string
  lastName?: string
  invoiceNumber?: string
  licensePlate?: string
  brand_?: string
  model?: string
}

const ClaimSubmittedEmail = ({
  firstName, lastName, invoiceNumber, licensePlate, brand_, model,
}: Props) => (
  <Html lang="nl" dir="ltr">
    <Head />
    <Preview>Bevestiging van uw claim {invoiceNumber ?? ''}</Preview>
    <Body style={main}>
      <Container style={container}>
        <Section style={header}>
          <Text style={brand}>VOORBEELD AUTOBEDRIJF</Text>
        </Section>
        <Heading style={h1}>Uw claim is ontvangen</Heading>
        <Text style={text}>
          Beste {firstName ?? 'klant'} {lastName ?? ''},
        </Text>
        <Text style={text}>
          Bedankt voor het indienen van uw claim. Hieronder vindt u ter
          bevestiging de gegevens die u heeft ingediend. Bewaar deze mail als
          bewijs van uw indiening.
        </Text>
        <Section style={dataBox}>
          <Text style={dataRow}><span style={dataLabel}>Factuurnummer: </span>{invoiceNumber ?? '—'}</Text>
          <Text style={dataRow}><span style={dataLabel}>Naam: </span>{firstName ?? ''} {lastName ?? ''}</Text>
          <Text style={dataRow}><span style={dataLabel}>Kenteken: </span>{licensePlate ?? '—'}</Text>
          <Text style={dataRow}><span style={dataLabel}>Merk: </span>{brand_ ?? '—'}</Text>
          <Text style={dataRow}><span style={dataLabel}>Model: </span>{model ?? '—'}</Text>
        </Section>
        <Text style={text}>
          U kunt de status van uw claim op elk moment volgen via onderstaande knop.
        </Text>
        <Button href={`${PUBLIC_BASE_URL}/claim/status`} style={button}>
          Bekijk status
        </Button>
        <Text style={footer}>
          {SITE_NAME} — Deze mail is automatisch verzonden naar aanleiding van
          uw claim-indiening.
        </Text>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: ClaimSubmittedEmail,
  subject: (d: Record<string, any>) =>
    `Bevestiging claim ${d.invoiceNumber ?? ''}`.trim(),
  displayName: 'Klant — claim ingediend',
  previewData: {
    firstName: 'Jan', lastName: 'de Vries', invoiceNumber: 'F-12345',
    licensePlate: '12-ABC-3', brand_: 'Volkswagen', model: 'Golf',
  },
} satisfies TemplateEntry
