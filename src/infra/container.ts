import {
  InMemoryBusinessRepository,
  InMemoryRequestRepository,
  InMemoryBookingRepository,
  InMemoryOrderRepository,
  InMemoryChatRepository,
  SystemClock,
  LocalNotifier,
  DeterministicLlmClient
} from './InMemoryAdapters';

export interface AppContainer {
  businessRepo: InMemoryBusinessRepository;
  requestRepo: InMemoryRequestRepository;
  bookingRepo: InMemoryBookingRepository;
  orderRepo: InMemoryOrderRepository;
  chatRepo: InMemoryChatRepository;
  clock: SystemClock;
  notifier: LocalNotifier;
  llmClient: DeterministicLlmClient;
}

// Global singleton container for development, testing, and UI consumption
export const appContainer: AppContainer = {
  businessRepo: new InMemoryBusinessRepository(),
  requestRepo: new InMemoryRequestRepository(),
  bookingRepo: new InMemoryBookingRepository(),
  orderRepo: new InMemoryOrderRepository(),
  chatRepo: new InMemoryChatRepository(),
  clock: new SystemClock(),
  notifier: new LocalNotifier(),
  llmClient: new DeterministicLlmClient(),
};
