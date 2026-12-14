import * as React from 'npm:react@18.3.1'
import {
  Body, Container, Head, Heading, Html, Link, Preview, Section, Text,
} from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.ts'
import {
  APPEAL_EMAIL, SITE_NAME, brand, container, footer, h1, header, main, quote,
  text,
} from './_brand.ts'

interface Props {
  firstName?: string
  invoiceNumber?: string
  motivation?: string
}

const ClaimFinalRejectedEmail = ({ firstName, invoiceNumber, motivation }: Props) => (
  <Html lang="nl" dir="ltr">
    <Head />
    <Preview>Beslissing over uw claim</Preview>
    <Body style={main}>
      <Container style={container}>
        <Section style={header}>
          <Text style={brand}>VOORBEELD AUTOBEDRIJF</Text>
        </Section>
        <Heading style={h1}>Beslissing over uw claim</Heading>
        <Text style={text}>Beste {firstName ?? 'klant'},</Text>
        <Text style={text}>
          Uw claim met factuurnummer <strong>{invoiceNumber ?? '—'}</strong> is
          beoordeeld. Helaas moeten wij u meedelen dat uw claim is{' '}
          <strong>afgewezen</strong>. Onze motivatie:
        </Text>
        <Text style={quote}>{motivation ?? ''}</Text>
        <Heading style={{ ...h1, fontSize: '17px' }}>Bezwaar maken</Heading>
        <Text style={text}>
          Bent u het niet eens met deze beslissing? Dan kunt u binnen 14 dagen
          schriftelijk bezwaar indienen. Stuur uw bezwaar, voorzien van uw
          factuurnummer en motivatie, naar{' '}
          <Link href={`mailto:${APPEAL_EMAIL}`} style={{ color: '#c41a2a' }}>
            {APPEAL_EMAIL}
          </Link>
          . Wij nemen uw bezwaar dan opnieuw in behandeling.
        </Text>
        <Text style={footer}>{SITE_NAME}</Text>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: ClaimFinalRejectedEmail,
  subject: 'Beslissing over uw claim',
  displayName: 'Klant — definitief afgewezen',
  previewData: {
    firstName: 'Jan', invoiceNumber: 'F-12345',
    motivation: 'De gemelde schade valt buiten de garantievoorwaarden en kan daarom niet worden gehonoreerd.',
  },
} satisfies TemplateEntry
