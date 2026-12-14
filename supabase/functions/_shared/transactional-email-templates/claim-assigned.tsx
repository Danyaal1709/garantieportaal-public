import * as React from 'npm:react@18.3.1'
import {
  Body, Button, Container, Head, Heading, Html, Preview, Section, Text,
} from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.ts'
import {
  PUBLIC_BASE_URL, SITE_NAME, brand, button, container, footer, h1, header,
  main, text,
} from './_brand.ts'

interface Props {
  firstName?: string
  invoiceNumber?: string
  assigneeName?: string
}

const ClaimAssignedEmail = ({ firstName, invoiceNumber, assigneeName }: Props) => (
  <Html lang="nl" dir="ltr">
    <Head />
    <Preview>Uw claim wordt behandeld</Preview>
    <Body style={main}>
      <Container style={container}>
        <Section style={header}>
          <Text style={brand}>VOORBEELD AUTOBEDRIJF</Text>
        </Section>
        <Heading style={h1}>Uw claim wordt behandeld</Heading>
        <Text style={text}>Beste {firstName ?? 'klant'},</Text>
        <Text style={text}>
          Goed nieuws: uw claim met factuurnummer{' '}
          <strong>{invoiceNumber ?? '—'}</strong> is opgepakt door{' '}
          <strong>{assigneeName ?? 'een medewerker'}</strong>. U ontvangt
          automatisch bericht zodra er een update is.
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
  component: ClaimAssignedEmail,
  subject: 'Uw claim wordt behandeld',
  displayName: 'Klant — claim toegewezen',
  previewData: { firstName: 'Jan', invoiceNumber: 'F-12345', assigneeName: 'Medewerker Drie' },
} satisfies TemplateEntry
