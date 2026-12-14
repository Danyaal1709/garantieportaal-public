/// <reference types="npm:@types/react@18.3.1" />
import * as React from 'npm:react@18.3.1'

export interface TemplateEntry {
  component: React.ComponentType<any>
  subject: string | ((data: Record<string, any>) => string)
  to?: string
  displayName?: string
  previewData?: Record<string, any>
}

import { template as claimSubmitted } from './claim-submitted.tsx'
import { template as claimAssigned } from './claim-assigned.tsx'
import { template as claimPublicUpdate } from './claim-public-update.tsx'
import { template as claimFinalApproved } from './claim-final-approved.tsx'
import { template as claimFinalRejected } from './claim-final-rejected.tsx'
import { template as staffNewClaim } from './staff-new-claim.tsx'
import { template as staffIpBlocked } from './staff-ip-blocked.tsx'
import { template as staffInternalNote } from './staff-internal-note.tsx'
import { template as claimResponseRequested } from './claim-response-requested.tsx'
import { template as staffCustomerResponse } from './staff-customer-response.tsx'
import { template as staffClaimAutoAssigned } from './staff-claim-auto-assigned.tsx'
import { template as staffClaimStaleReminder } from './staff-claim-stale-reminder.tsx'
import { template as chatAppointmentBooked } from './chat-appointment-booked.tsx'
import { template as chatAppointmentCustomerConfirmation } from './chat-appointment-customer-confirmation.tsx'
import { template as chatReminderCustomer } from './chat-reminder-customer.tsx'
import { template as chatReminderStaff } from './chat-reminder-staff.tsx'
import { template as chatInvitationCustomer } from './chat-invitation-customer.tsx'
import { template as aftersalesInvitationCustomer } from './aftersales-invitation-customer.tsx'
import { template as aftersalesAppointmentCustomerConfirmation } from './aftersales-appointment-customer-confirmation.tsx'
import { template as aftersalesAppointmentBookedStaff } from './aftersales-appointment-booked-staff.tsx'

export const TEMPLATES: Record<string, TemplateEntry> = {
  'claim-submitted': claimSubmitted,
  'claim-assigned': claimAssigned,
  'claim-public-update': claimPublicUpdate,
  'claim-final-approved': claimFinalApproved,
  'claim-final-rejected': claimFinalRejected,
  'staff-new-claim': staffNewClaim,
  'staff-ip-blocked': staffIpBlocked,
  'staff-internal-note': staffInternalNote,
  'claim-response-requested': claimResponseRequested,
  'staff-customer-response': staffCustomerResponse,
  'staff-claim-auto-assigned': staffClaimAutoAssigned,
  'staff-claim-stale-reminder': staffClaimStaleReminder,
  'chat-appointment-booked': chatAppointmentBooked,
  'chat-appointment-customer-confirmation': chatAppointmentCustomerConfirmation,
  'chat-reminder-customer': chatReminderCustomer,
  'chat-reminder-staff': chatReminderStaff,
  'chat-invitation-customer': chatInvitationCustomer,
  'aftersales-invitation-customer': aftersalesInvitationCustomer,
  'aftersales-appointment-customer-confirmation': aftersalesAppointmentCustomerConfirmation,
  'aftersales-appointment-booked-staff': aftersalesAppointmentBookedStaff,
}
