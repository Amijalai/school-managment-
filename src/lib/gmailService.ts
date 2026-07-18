/**
 * Dedicated service module to interface with the Google Gmail API.
 * Encapsulates robust email operations: listing messages with query support,
 * fetching detailed content, sending emails, and managing states (read, trash, labels).
 */

export interface GmailMessageDetail {
  id: string;
  threadId: string;
  snippet: string;
  subject: string;
  from: string;
  to: string;
  date: string;
  body: string;
  labels: string[];
}

export interface GmailListOptions {
  maxResults?: number;
  q?: string;
  labelIds?: string[];
}

/**
 * Helper to decode safe base64 strings returned by the Gmail API payload.
 */
function decodeBase64(base64Str: string): string {
  try {
    // Replace URL-safe base64 characters
    const normalized = base64Str.replace(/-/g, "+").replace(/_/g, "/");
    return decodeURIComponent(
      atob(normalized)
        .split("")
        .map((c) => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2))
        .join("")
    );
  } catch (err) {
    console.error("Failed to decode base64 body content:", err);
    return "";
  }
}

/**
 * Extracts the email body from various parts of the Gmail message payload structure.
 */
function parseMessageBody(payload: any): string {
  if (!payload) return "";

  // 1. Check if the body data is directly in the payload
  if (payload.body && payload.body.data) {
    return decodeBase64(payload.body.data);
  }

  // 2. Otherwise recursively scan standard parts
  if (payload.parts && Array.isArray(payload.parts)) {
    for (const part of payload.parts) {
      // Prioritize plain text bodies
      if (part.mimeType === "text/plain" && part.body && part.body.data) {
        return decodeBase64(part.body.data);
      }
    }
    // Fallback to html or other types of parts if text/plain is missing
    for (const part of payload.parts) {
      if (part.body && part.body.data) {
        return decodeBase64(part.body.data);
      }
      if (part.parts) {
        const nestedBody = parseMessageBody(part);
        if (nestedBody) return nestedBody;
      }
    }
  }

  return "";
}

/**
 * Fetch a list of Gmail messages matching criteria.
 */
export async function listGmailMessages(
  accessToken: string,
  options: GmailListOptions = {}
): Promise<GmailMessageDetail[]> {
  const maxResults = options.maxResults || 10;
  const labelIds = options.labelIds || ["INBOX"];
  const q = options.q || "";

  // Construct query string parameters
  const queryParams = new URLSearchParams({
    maxResults: maxResults.toString(),
  });

  if (q) queryParams.append("q", q);
  labelIds.forEach((label) => queryParams.append("labelIds", label));

  try {
    const listResponse = await fetch(
      `https://gmail.googleapis.com/gmail/v1/users/me/messages?${queryParams.toString()}`,
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
      }
    );

    if (!listResponse.ok) {
      const errorText = await listResponse.text();
      throw new Error(`Gmail List API error: ${listResponse.status} - ${errorText}`);
    }

    const listData = await listResponse.json();
    const messages: any[] = listData.messages || [];

    // Resolve details for each message in parallel
    const detailedMessages = await Promise.all(
      messages.map(async (msg) => {
        try {
          return await getGmailMessageDetails(accessToken, msg.id);
        } catch (e) {
          console.error(`Error resolving detailed message ${msg.id}:`, e);
          return null;
        }
      })
    );

    return detailedMessages.filter((m): m is GmailMessageDetail => m !== null);
  } catch (error) {
    console.error("Error listing Gmail messages:", error);
    throw error;
  }
}

/**
 * Retrieve complete details of a specific Gmail message.
 */
export async function getGmailMessageDetails(
  accessToken: string,
  messageId: string
): Promise<GmailMessageDetail> {
  const detailResponse = await fetch(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages/${messageId}`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );

  if (!detailResponse.ok) {
    const errorText = await detailResponse.text();
    throw new Error(`Gmail Details API error: ${detailResponse.status} - ${errorText}`);
  }

  const detailData = await detailResponse.json();
  const headers = detailData.payload?.headers || [];

  const subject = headers.find((h: any) => h.name.toLowerCase() === "subject")?.value || "No Subject";
  const from = headers.find((h: any) => h.name.toLowerCase() === "from")?.value || "Unknown Sender";
  const to = headers.find((h: any) => h.name.toLowerCase() === "to")?.value || "Unknown Recipient";
  const date = headers.find((h: any) => h.name.toLowerCase() === "date")?.value || "";

  const parsedBody = parseMessageBody(detailData.payload);

  return {
    id: detailData.id,
    threadId: detailData.threadId,
    snippet: detailData.snippet || "",
    subject,
    from,
    to,
    date,
    body: parsedBody || detailData.snippet || "",
    labels: detailData.labelIds || [],
  };
}

/**
 * Dispatches an email via the Gmail send API.
 */
export async function composeAndSendGmail(
  accessToken: string,
  to: string,
  subject: string,
  body: string
): Promise<any> {
  try {
    const emailContent = [
      `To: ${to}`,
      "Content-Type: text/plain; charset=utf-8",
      "MIME-Version: 1.0",
      `Subject: ${subject}`,
      "",
      body,
    ].join("\r\n");

    // Base64URL encoding suitable for MIME standard raw sends
    const base64SafeEmail = btoa(unescape(encodeURIComponent(emailContent)))
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");

    const response = await fetch(
      "https://gmail.googleapis.com/gmail/v1/users/me/messages/send",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          raw: base64SafeEmail,
        }),
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Gmail composeAndSend error: ${response.status} - ${errorText}`);
    }

    return await response.json();
  } catch (error) {
    console.error("Error composing and sending Gmail:", error);
    throw error;
  }
}

/**
 * Move message to trash.
 */
export async function trashGmailMessage(
  accessToken: string,
  messageId: string
): Promise<any> {
  try {
    const response = await fetch(
      `https://gmail.googleapis.com/gmail/v1/users/me/messages/${messageId}/trash`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Gmail trash error: ${response.status} - ${errorText}`);
    }

    return await response.json();
  } catch (error) {
    console.error(`Error trashing message ${messageId}:`, error);
    throw error;
  }
}

/**
 * Modify label identifiers on a Gmail message (e.g. mark as Read by removing UNREAD).
 */
export async function modifyGmailLabels(
  accessToken: string,
  messageId: string,
  addLabelIds: string[],
  removeLabelIds: string[]
): Promise<any> {
  try {
    const response = await fetch(
      `https://gmail.googleapis.com/gmail/v1/users/me/messages/${messageId}/modify`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          addLabelIds,
          removeLabelIds,
        }),
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Gmail modify error: ${response.status} - ${errorText}`);
    }

    return await response.json();
  } catch (error) {
    console.error(`Error modifying labels for ${messageId}:`, error);
    throw error;
  }
}
