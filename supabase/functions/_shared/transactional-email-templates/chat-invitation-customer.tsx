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
  employeeName?: string
  inviteUrl?: string
}

const ChatInvitationCustomerEmail = ({ firstName, invoiceNumber, employeeName, inviteUrl }: Props) => (
  <Html lang="nl" dir="ltr">
    <Head />
    <Preview>Plan een chat-afspraak met uw claim behandelaar</Preview>
    <Body style={main}>
      <Container style={container}>
        <Section style={header}>
          <Text style={brand}>{SITE_NAME.toUpperCase()}</Text>
        </Section>
        <Heading style={h1}>Plan een chat-afspraak in</Heading>
        <Text style={text}>
          Beste {firstName ?? 'klant'},
        </Text>
        <Text style={text}>
          Om uw garantieclaim{invoiceNumber ? ` (${invoiceNumber})` : ''} zo soepel
          mogelijk te laten verlopen, nodigen wij u graag uit voor een korte chat-afspraak
          met uw claim behandelaar{employeeName ? ` ${employeeName}` : ''}. Tijdens dit
          gesprek kunnen wij eventuele vragen direct met u doornemen, aanvullende informatie
          opvragen en u in één keer verder helpen.
        </Text>
        <Text style={text}>
          U kunt zelf eenvoudig een moment kiezen dat u het beste uitkomt via onze
          persoonlijke uitnodigingspagina. Daar hoeft u geen factuurnummer of kenteken in
          te vullen.
        </Text>
        <Section style={{ textAlign: 'center', margin: '24px 0' }}>
          <Button href={inviteUrl ?? PUBLIC_BASE_URL} style={button}>
            Plan mijn chat-afspraak
          </Button>
        </Section>
        <Text style={{ ...text, fontSize: '13px', color: '#6b7280' }}>
          Deze uitnodiging is persoonlijk en gaat niet ten koste van uw eigen mogelijkheid om
          maximaal 3 chat-afspraken in te plannen.
        </Text>
        <Text style={text}>
          Mocht een chat-afspraak niet nodig zijn, dan kunt u deze e-mail gerust negeren.
          Wij behandelen uw claim uiteraard ook zonder gesprek met de gebruikelijke zorg en aandacht.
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
  component: ChatInvitationCustomerEmail,
  subject: (d: Record<string, any>) =>
    `Uitnodiging: plan een chat-afspraak voor uw claim${d.invoiceNumber ? ` (${d.invoiceNumber})` : ''}`,
  displayName: 'Klant — uitnodiging chat-afspraak',
  previewData: {
    firstName: 'Jan',
    invoiceNumber: 'F-12345',
    employeeName: 'Medewerker Twee',
    inviteUrl: `${PUBLIC_BASE_URL}/chat-afspraak-uitnodiging/voorbeeld-token`,
  },
} satisfies TemplateEntry
