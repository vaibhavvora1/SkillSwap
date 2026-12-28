export async function registrationStep(trace, stage, operation) {
  trace(`${stage}_started`);
  try {
    const result = await operation();
    trace(`${stage}_completed`);
    return result;
  } catch (err) {
    trace(`${stage}_failed`);
    throw err;
  }
}
