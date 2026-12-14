import * as React from 'npm:react@18.3.1'
import {
  Body, Button, Container, Head, Heading, Html, Preview, Section, Text,
} from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.ts'
import {
  PUBLIC_BASE_URL, SITE_NAME, brand, button, container, footer, h1, header, main, text,
} from './_brand.ts'

interface Props {
  firstName?: string
  invoiceNumber?: string
  message?: string
}

const ClaimResponseRequestedEmail = (_: Props) => (
  <Html lang="nl" dir="ltr">
    <Head />
    <Preview>U heeft een nieuw bericht in het garantieportaal: Aanvullende informatie vereist</Preview>
    <Body style={main}>
      <Container style={container}>
        <Section style={header}>
          <Text style={brand}>{SITE_NAME}</Text>
        </Section>
        <Text style={text}>
          Beste klant u heeft een nieuw bericht in het garantieportaal: Aanvullende informatie vereist. Bekijk het volledige bericht in het portaal.
        </Text>
        <Button href={`${PUBLIC_BASE_URL}/claim/status`} style={button}>
          Bekijk bericht in portaal
        </Button>
        <Text style={footer}>{SITE_NAME}</Text>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: ClaimResponseRequestedEmail,
  subject: (d: Record<string, any>) =>
    `Aanvullende informatie nodig — claim ${d.invoiceNumber ?? ''}`,
  displayName: 'Klant — aanvullende informatie gevraagd',
  previewData: {
    firstName: 'Jan',
    invoiceNumber: 'F-12345',
    message: 'Kunt u een duidelijke foto van het schadebeeld bijvoegen?',
  },
} satisfies TemplateEntry
