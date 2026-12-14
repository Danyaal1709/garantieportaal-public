import * as React from 'npm:react@18.3.1'
import {
  Body, Button, Container, Head, Heading, Html, Preview, Section, Text,
} from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.ts'
import {
  PUBLIC_BASE_URL, SITE_NAME, brand, button, container, footer, h1, header,
  main, quote, text,
} from './_brand.ts'

interface Props {
  firstName?: string
  invoiceNumber?: string
  motivation?: string
}

const ClaimFinalApprovedEmail = ({ firstName, invoiceNumber, motivation }: Props) => (
  <Html lang="nl" dir="ltr">
    <Head />
    <Preview>Uw claim is gehonoreerd</Preview>
    <Body style={main}>
      <Container style={container}>
        <Section style={header}>
          <Text style={brand}>VOORBEELD AUTOBEDRIJF</Text>
        </Section>
        <Heading style={h1}>Uw claim is gehonoreerd</Heading>
        <Text style={text}>Beste {firstName ?? 'klant'},</Text>
        <Text style={text}>
          Uw claim met factuurnummer <strong>{invoiceNumber ?? '—'}</strong> is
          beoordeeld en <strong>gehonoreerd</strong>. Onze motivatie:
        </Text>
        <Text style={quote}>{motivation ?? ''}</Text>
        <Heading style={{ ...h1, fontSize: '17px' }}>Een afspraak inplannen</Heading>
        <Text style={text}>
          Neem telefonisch of via onze website contact op met Voorbeeld Autobedrijf
          om uw afspraak voor de afhandeling in te plannen. Houd uw
          factuurnummer en kenteken bij de hand.
        </Text>
        <Button href={`${PUBLIC_BASE_URL}/claim/status`} style={button}>
          Bekijk status
        </Button>
        <Text style={footer}>{SITE_NAME}</Text>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: ClaimFinalApprovedEmail,
  subject: 'Uw claim is gehonoreerd',
  displayName: 'Klant — definitief gehonoreerd',
  previewData: {
    firstName: 'Jan', invoiceNumber: 'F-12345',
    motivation: 'Het gemelde gebrek valt binnen de garantievoorwaarden en wordt door ons hersteld.',
  },
} satisfies TemplateEntry
