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
  updateText?: string
}

const ClaimPublicUpdateEmail = ({ firstName, invoiceNumber, updateText }: Props) => (
  <Html lang="nl" dir="ltr">
    <Head />
    <Preview>Nieuwe update over uw claim</Preview>
    <Body style={main}>
      <Container style={container}>
        <Section style={header}>
          <Text style={brand}>VOORBEELD AUTOBEDRIJF</Text>
        </Section>
        <Heading style={h1}>Nieuwe update over uw claim</Heading>
        <Text style={text}>Beste {firstName ?? 'klant'},</Text>
        <Text style={text}>
          Er is een nieuwe statusupdate geplaatst voor uw claim met
          factuurnummer <strong>{invoiceNumber ?? '—'}</strong>:
        </Text>
        <Text style={quote}>{updateText ?? ''}</Text>
        <Button href={`${PUBLIC_BASE_URL}/claim/status`} style={button}>
          Bekijk volledige status
        </Button>
        <Text style={footer}>{SITE_NAME}</Text>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: ClaimPublicUpdateEmail,
  subject: 'Nieuwe update over uw claim',
  displayName: 'Klant — publieke update',
  previewData: {
    firstName: 'Jan', invoiceNumber: 'F-12345',
    updateText: 'We hebben uw foto’s ontvangen en plannen volgende week een inspectie in.',
  },
} satisfies TemplateEntry
