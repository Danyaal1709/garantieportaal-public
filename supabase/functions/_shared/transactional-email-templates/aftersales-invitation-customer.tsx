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
  licensePlate?: string
  employeeName?: string
  inviteUrl?: string
}

const AftersalesInvitationCustomerEmail = ({ firstName, invoiceNumber, licensePlate, employeeName, inviteUrl }: Props) => (
  <Html lang="nl" dir="ltr">
    <Head />
    <Preview>Plan uw aftersales-afspraak in</Preview>
    <Body style={main}>
      <Container style={container}>
        <Section style={header}>
          <Text style={brand}>{SITE_NAME.toUpperCase()}</Text>
        </Section>
        <Heading style={h1}>Plan uw aftersales-afspraak in</Heading>
        <Text style={text}>Beste {firstName ?? 'klant'},</Text>
        <Text style={text}>
          Voor uw claim{invoiceNumber ? ` (${invoiceNumber})` : ''}
          {licensePlate ? ` op kenteken ${licensePlate}` : ''} willen wij uw voertuig graag
          fysiek inbrengen bij onze aftersales-afdeling
          {employeeName ? `, bij voorkeur bij ${employeeName}` : ''}.
        </Text>
        <Text style={text}>
          Via onderstaande knop kunt u zelf een moment kiezen dat u het beste uitkomt. U
          ontvangt na bevestiging een e-mail met de exacte datum, tijd en locatie.
        </Text>
        <Section style={{ textAlign: 'center', margin: '24px 0' }}>
          <Button href={inviteUrl ?? PUBLIC_BASE_URL} style={button}>
            Plan mijn aftersales-afspraak
          </Button>
        </Section>
        <Text style={{ ...text, fontSize: '13px', color: '#6b7280' }}>
          Deze uitnodiging is persoonlijk en blijft 14 dagen geldig.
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
  component: AftersalesInvitationCustomerEmail,
  subject: (d: Record<string, any>) =>
    `Uitnodiging: plan uw aftersales-afspraak${d.invoiceNumber ? ` (${d.invoiceNumber})` : ''}`,
  displayName: 'Klant — uitnodiging aftersales-afspraak',
  previewData: {
    firstName: 'Jan',
    invoiceNumber: 'F-12345',
    licensePlate: '12-ABC-3',
    employeeName: 'Medewerker Twee',
    inviteUrl: `${PUBLIC_BASE_URL}/aftersales/boeken/voorbeeld-token`,
  },
} satisfies TemplateEntry
