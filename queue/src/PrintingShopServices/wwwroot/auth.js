window.printingShopAuth = {
  async postJson(url, body) {
    try {
      const response = await fetch(url, {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(body)
      });

      let payload = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }

      return {
        ok: response.ok,
        error: payload && payload.error ? payload.error : null
      };
    } catch {
      return {
        ok: false,
        error: 'The Authentication Service Is Unavailable. Try Again.'
      };
    }
  }
};
