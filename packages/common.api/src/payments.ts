import { env } from 'common.env';
import { HttpMethod } from './config';

enum PaymentsQueryKey {
  StudentPayments = 'StudentPayments',
  TutorPayments = 'TutorPayments',
  SearchPayments = 'SearchPayments',
  AddInvoice = 'AddInvoice',
  DeleteRecipientInvoice = 'DeleteRecipientInvoice',
  GetRecipientInvoiceByTutor = 'GetRecipientInvoiceByTutor',
  GetRecipientInvoiceByStudent = 'GetRecipientInvoiceByStudent',
  UpdatePayment = 'UpdatePayment',
  PaymentUnilateralConfirmation = 'PaymentUnilateralConfirmation',
  PaymentReceiverConfirmation = 'PaymentReceiverConfirmation',
  PaymentSenderConfirmation = 'PaymentSenderConfirmation',
  TutorRecipientInvoiceStatistics = 'TutorRecipientInvoiceStatistics',
}

export type RecipientInvoiceStatusStatistics = {
  count: number;
  total_sum: string;
  distinct_student_id_count: number;
};

export type AllTimeRecipientInvoiceStatistics = {
  wf_payment: RecipientInvoiceStatusStatistics;
  wf_confirmation: RecipientInvoiceStatusStatistics;
};

const paymentsApiConfig = {
  [PaymentsQueryKey.StudentPayments]: {
    getUrl: () => {
      return `${env.VITE_SERVER_URL_BACKEND}/api/protected/invoice-service/roles/student/recipient-invoices/searches/`;
    },
    method: HttpMethod.POST,
  },

  [PaymentsQueryKey.TutorPayments]: {
    getUrl: () => {
      return `${env.VITE_SERVER_URL_BACKEND}/api/protected/invoice-service/roles/tutor/recipient-invoices/searches/`;
    },
    method: HttpMethod.POST,
  },

  [PaymentsQueryKey.SearchPayments]: {
    getUrl: () =>
      `${env.VITE_SERVER_URL_BACKEND}/api/protected/invoice-service/roles/tutor/recipient-invoices/searches/`,
    method: HttpMethod.POST,
  },

  [PaymentsQueryKey.AddInvoice]: {
    getUrl: (classroomId: string) =>
      `${env.VITE_SERVER_URL_BACKEND}/api/protected/invoice-service/roles/tutor/classrooms/${classroomId}/invoices/`,
    method: HttpMethod.POST,
  },

  [PaymentsQueryKey.DeleteRecipientInvoice]: {
    getUrl: (id: string) =>
      `${env.VITE_SERVER_URL_BACKEND}/api/protected/invoice-service/roles/tutor/recipient-invoices/${id}/`,
    method: HttpMethod.DELETE,
  },

  [PaymentsQueryKey.GetRecipientInvoiceByTutor]: {
    getUrl: (id: string) =>
      `${env.VITE_SERVER_URL_BACKEND}/api/protected/invoice-service/roles/tutor/recipient-invoices/${id}/`,
    method: HttpMethod.GET,
  },
  [PaymentsQueryKey.GetRecipientInvoiceByStudent]: {
    getUrl: (id: string) =>
      `${env.VITE_SERVER_URL_BACKEND}/api/protected/invoice-service/roles/student/recipient-invoices/${id}/`,
    method: HttpMethod.GET,
  },
  [PaymentsQueryKey.UpdatePayment]: {
    getUrl: (id: string) =>
      `${env.VITE_SERVER_URL_BACKEND}/api/protected/invoice-service/roles/tutor/recipient-invoices/${id}/`,
    method: HttpMethod.PATCH,
  },
  [PaymentsQueryKey.PaymentUnilateralConfirmation]: {
    getUrl: (recipient_invoice_id: string) =>
      `${env.VITE_SERVER_URL_BACKEND}/api/protected/invoice-service/roles/tutor/recipient-invoices/${recipient_invoice_id}/payment-confirmations/unilateral/`,
    method: HttpMethod.POST,
  },
  [PaymentsQueryKey.PaymentReceiverConfirmation]: {
    getUrl: (recipient_invoice_id: string) =>
      `${env.VITE_SERVER_URL_BACKEND}/api/protected/invoice-service/roles/tutor/recipient-invoices/${recipient_invoice_id}/payment-confirmations/receiver/`,
    method: HttpMethod.POST,
  },
  [PaymentsQueryKey.PaymentSenderConfirmation]: {
    getUrl: (recipient_invoice_id: string) =>
      `${env.VITE_SERVER_URL_BACKEND}/api/protected/invoice-service/roles/student/recipient-invoices/${recipient_invoice_id}/payment-confirmations/sender/`,
    method: HttpMethod.POST,
  },
  [PaymentsQueryKey.TutorRecipientInvoiceStatistics]: {
    getUrl: () =>
      `${env.VITE_SERVER_URL_BACKEND}/api/protected/invoice-service/roles/tutor/recipient-invoice-statistics/`,
    method: HttpMethod.GET,
  },
};

export { paymentsApiConfig, PaymentsQueryKey };
