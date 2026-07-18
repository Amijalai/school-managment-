/**
 * Google Workspace APIs - Fetch Wrappers
 * Integrates Google Drive, Google Sheets, and Google Classroom APIs using the memory-cached OAuth access token.
 */

// --- GOOGLE DRIVE API ---
export interface GoogleDriveFile {
  id: string;
  name: string;
  mimeType: string;
  webViewLink?: string;
  iconLink?: string;
  modifiedTime?: string;
  size?: string;
}

export async function fetchDriveFiles(accessToken: string): Promise<GoogleDriveFile[]> {
  try {
    const response = await fetch(
      "https://www.googleapis.com/drive/v3/files?pageSize=15&fields=files(id,name,mimeType,webViewLink,iconLink,modifiedTime,size)&orderBy=modifiedTime%20desc",
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Google Drive API error: ${response.status} - ${errorText}`);
    }

    const data = await response.json();
    return data.files || [];
  } catch (error) {
    console.error("Error in fetchDriveFiles:", error);
    throw error;
  }
}

export async function createDriveFile(
  accessToken: string,
  name: string,
  mimeType: string,
  content?: string
): Promise<GoogleDriveFile> {
  try {
    // 1. Create Metadata
    const metadata = {
      name,
      mimeType,
    };

    let response;
    if (content) {
      // Create multipart request
      const boundary = "foo_bar_boundary";
      const multipartBody = 
        `--${boundary}\r\n` +
        `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
        `${JSON.stringify(metadata)}\r\n` +
        `--${boundary}\r\n` +
        `Content-Type: text/plain\r\n\r\n` +
        `${content}\r\n` +
        `--${boundary}--`;

      response = await fetch(
        "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,webViewLink",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": `multipart/related; boundary=${boundary}`,
          },
          body: multipartBody,
        }
      );
    } else {
      // Just metadata creation
      response = await fetch(
        "https://www.googleapis.com/drive/v3/files?fields=id,name,mimeType,webViewLink",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(metadata),
        }
      );
    }

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Google Drive file creation failed: ${response.status} - ${errorText}`);
    }

    return await response.json();
  } catch (error) {
    console.error("Error in createDriveFile:", error);
    throw error;
  }
}

export async function deleteDriveFile(accessToken: string, fileId: string): Promise<boolean> {
  try {
    const response = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}`, {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Google Drive delete failed: ${response.status} - ${errorText}`);
    }

    return true;
  } catch (error) {
    console.error("Error in deleteDriveFile:", error);
    throw error;
  }
}


// --- GOOGLE SHEETS API ---
export interface SpreadsheetData {
  spreadsheetId: string;
  title: string;
  values: string[][];
}

export async function fetchSpreadsheetData(
  accessToken: string,
  spreadsheetId: string,
  range: string = "Sheet1!A1:Z50"
): Promise<SpreadsheetData> {
  try {
    // Fetch spreadsheet metadata for title
    const metaResponse = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}?fields=properties(title)`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    let title = "Spreadsheet";
    if (metaResponse.ok) {
      const metaData = await metaResponse.json();
      title = metaData.properties?.title || "Spreadsheet";
    }

    // Fetch grid values
    const response = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(range)}`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Google Sheets API error: ${response.status} - ${errorText}`);
    }

    const data = await response.json();
    return {
      spreadsheetId,
      title,
      values: data.values || [],
    };
  } catch (error) {
    console.error("Error in fetchSpreadsheetData:", error);
    throw error;
  }
}

export async function updateSpreadsheetData(
  accessToken: string,
  spreadsheetId: string,
  range: string,
  values: string[][]
): Promise<any> {
  try {
    const response = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(range)}?valueInputOption=USER_ENTERED`,
      {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          range,
          majorDimension: "ROWS",
          values,
        }),
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Google Sheets update error: ${response.status} - ${errorText}`);
    }

    return await response.json();
  } catch (error) {
    console.error("Error in updateSpreadsheetData:", error);
    throw error;
  }
}

export async function createSpreadsheet(accessToken: string, title: string): Promise<any> {
  try {
    const response = await fetch("https://sheets.googleapis.com/v4/spreadsheets", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        properties: {
          title,
        },
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Google Sheets create error: ${response.status} - ${errorText}`);
    }

    return await response.json();
  } catch (error) {
    console.error("Error in createSpreadsheet:", error);
    throw error;
  }
}


// --- GOOGLE CLASSROOM API ---
export interface ClassroomCourse {
  id: string;
  name: string;
  section?: string;
  descriptionHeading?: string;
  room?: string;
  alternateLink?: string;
  courseState?: string;
}

export interface ClassroomCourseWork {
  id: string;
  courseId: string;
  title: string;
  description?: string;
  alternateLink?: string;
  state?: string;
  dueDate?: {
    year?: number;
    month?: number;
    day?: number;
  };
  dueTime?: {
    hours?: number;
    minutes?: number;
  };
  maxPoints?: number;
}

export interface ClassroomAnnouncement {
  id: string;
  courseId: string;
  text: string;
  alternateLink?: string;
  creationTime?: string;
}

export async function fetchClassroomCourses(accessToken: string): Promise<ClassroomCourse[]> {
  try {
    const response = await fetch(
      "https://classroom.googleapis.com/v1/courses?courseStates=ACTIVE",
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Google Classroom API error: ${response.status} - ${errorText}`);
    }

    const data = await response.json();
    return data.courses || [];
  } catch (error) {
    console.error("Error in fetchClassroomCourses:", error);
    throw error;
  }
}

export async function fetchClassroomCourseWork(
  accessToken: string,
  courseId: string
): Promise<ClassroomCourseWork[]> {
  try {
    const response = await fetch(
      `https://classroom.googleapis.com/v1/courses/${courseId}/courseWork?orderBy=dueDate%20desc`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      // If courseWork is empty/disabled for course, it might return 404/403. Let's return empty array.
      if (response.status === 404 || response.status === 403) return [];
      throw new Error(`Google Classroom coursework error: ${response.status} - ${errorText}`);
    }

    const data = await response.json();
    return data.courseWork || [];
  } catch (error) {
    console.error(`Error in fetchClassroomCourseWork for ${courseId}:`, error);
    return [];
  }
}

export async function fetchClassroomAnnouncements(
  accessToken: string,
  courseId: string
): Promise<ClassroomAnnouncement[]> {
  try {
    const response = await fetch(
      `https://classroom.googleapis.com/v1/courses/${courseId}/announcements`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    );

    if (!response.ok) {
      if (response.status === 404 || response.status === 403) return [];
      const errorText = await response.text();
      throw new Error(`Google Classroom announcements error: ${response.status} - ${errorText}`);
    }

    const data = await response.json();
    return data.announcements || [];
  } catch (error) {
    console.error(`Error in fetchClassroomAnnouncements for ${courseId}:`, error);
    return [];
  }
}


// --- GOOGLE GMAIL API ---
export interface GmailMessage {
  id: string;
  threadId: string;
  snippet?: string;
  subject?: string;
  from?: string;
  date?: string;
  body?: string;
}

export async function fetchGmailMessages(accessToken: string): Promise<GmailMessage[]> {
  try {
    const listResponse = await fetch(
      "https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=10",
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
    
    // Fetch individual details for each message
    const detailedMessages = await Promise.all(
      messages.map(async (msg) => {
        try {
          const detailResponse = await fetch(
            `https://gmail.googleapis.com/gmail/v1/users/me/messages/${msg.id}`,
            {
              headers: { Authorization: `Bearer ${accessToken}` },
            }
          );
          if (!detailResponse.ok) return null;
          const detailData = await detailResponse.json();
          
          const headers = detailData.payload?.headers || [];
          const subject = headers.find((h: any) => h.name.toLowerCase() === "subject")?.value || "No Subject";
          const from = headers.find((h: any) => h.name.toLowerCase() === "from")?.value || "Unknown Sender";
          const date = headers.find((h: any) => h.name.toLowerCase() === "date")?.value || "";

          return {
            id: detailData.id,
            threadId: detailData.threadId,
            snippet: detailData.snippet || "",
            subject,
            from,
            date,
            body: detailData.snippet || ""
          };
        } catch (e) {
          console.error(`Error fetching detailed message ${msg.id}`, e);
          return null;
        }
      })
    );

    return detailedMessages.filter((m) => m !== null) as GmailMessage[];
  } catch (error) {
    console.error("Error in fetchGmailMessages:", error);
    throw error;
  }
}

export async function sendGmailEmail(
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
      throw new Error(`Gmail send error: ${response.status} - ${errorText}`);
    }

    return await response.json();
  } catch (error) {
    console.error("Error in sendGmailEmail:", error);
    throw error;
  }
}
