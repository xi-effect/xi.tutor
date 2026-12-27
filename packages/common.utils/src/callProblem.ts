type CallProblemReporter = (error: Error, operation: string, state: string) => void;

let reporter: CallProblemReporter | undefined;

export function setCallProblemReporter(next: CallProblemReporter) {
  reporter = next;
}

export const reportCallProblem: CallProblemReporter = (error, operation, state) => {
  if (!reporter) {
    console.error('LiveKit', operation, error);
    return;
  }
  reporter(error, operation, state);
};
