function isWriteConflict(error) {
  return error?.code === 'P2034' || /deadlock|write conflict/i.test(error?.message || '');
}

export async function retryWriteConflict(action, attempts = 3) {
  let lastError;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try { return await action(attempt); }
    catch (error) {
      lastError = error;
      if (!isWriteConflict(error) || attempt === attempts) throw error;
      await new Promise((resolve) => setTimeout(resolve, 40 * attempt));
    }
  }
  throw lastError;
}

export { isWriteConflict };
