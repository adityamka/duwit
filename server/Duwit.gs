// Standalone Google Apps Script. Run setupDuwit once, then deploy as a web app.
// Only encrypted documents go into this application's private Drive folder.
function setupDuwit() {
  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty("folder")) {
    const folder = DriveApp.createFolder("Duwit · Data terenkripsi");
    props.setProperty("folder", folder.getId());
  }
  console.log(
    "Duwit siap. Sisa kuota penerima email hari ini: " +
      MailApp.getRemainingDailyQuota(),
  );
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  let response;
  try {
    if (!e.postData || e.postData.contents.length > 5000000)
      throw Error("size");
    const input = JSON.parse(e.postData.contents);
    lock.waitLock(15000);
    response = dispatch_(input, PropertiesService.getScriptProperties());
  } catch (err) {
    response = { status: err.message === "size" ? "size" : "failed" };
  } finally {
    if (lock.hasLock()) lock.releaseLock();
  }
  return ContentService.createTextOutput(JSON.stringify(response)).setMimeType(
    ContentService.MimeType.JSON,
  );
}

function digest_(value) {
  return Utilities.base64EncodeWebSafe(
    Utilities.computeDigest(
      Utilities.DigestAlgorithm.SHA_256,
      value,
      Utilities.Charset.UTF_8,
    ),
  );
}
function token_() {
  return (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, "");
}
function address_(value) {
  if (typeof value !== "string") return "";
  const email = value.trim().toLowerCase();
  return email.length <= 254 &&
    /^[a-z0-9._%+\-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(email)
    ? email
    : "";
}
function load_(props, id) {
  return JSON.parse(props.getProperty(id) || "null");
}
function write_(props, id, data) {
  props.setProperty(id, JSON.stringify(data));
}
function ok_(data) {
  return Object.assign({ status: "ok" }, data || {});
}
function fail_(status) {
  return { status };
}
function challenge_(props, email, id) {
  const allowed = props.getProperty("ALLOWED_EMAILS");
  if (allowed && !allowed.split(",").map(address_).includes(email))
    return fail_("restricted");
  const pending = load_(props, "otp:" + id);
  const now = Date.now();
  if (pending && now - pending.time < 60000) return fail_("wait");
  if (MailApp.getRemainingDailyQuota() < 1) return fail_("quota");
  const code = Utilities.getUuid().replace(/-/g, "").slice(0, 8).toUpperCase();
  const challenge = token_();
  // Never persist the email code itself.
  write_(props, "otp:" + id, {
    hash: digest_(challenge + code),
    challenge,
    time: now,
    tries: 0,
  });
  MailApp.sendEmail(
    email,
    "Kode masuk Duwit",
    "Kode verifikasi Duwit Anda adalah " +
      code +
      ". Berlaku 10 menit. Jangan bagikan kepada siapa pun. Abaikan jika Anda tidak memintanya.",
  );
  return ok_({ challenge });
}
function verify_(props, id, d, user) {
  const key = "otp:" + id,
    otp = load_(props, key);
  if (
    !otp ||
    !d.challenge ||
    otp.challenge !== d.challenge ||
    Date.now() - otp.time > 600000 ||
    otp.tries >= 5
  )
    return fail_("code");
  if (
    typeof d.code !== "string" ||
    digest_(otp.challenge + d.code.trim().toUpperCase()) !== otp.hash
  ) {
    otp.tries++;
    write_(props, key, otp);
    return fail_("code");
  }
  props.deleteProperty(key);
  const token = token_();
  const account = user || { sessions: [] };
  account.sessions = [digest_(token)].concat(account.sessions).slice(0, 10);
  write_(props, id, account);
  return ok_({
    token,
    snapshot: account.file ? readFile_(account.file) : null,
  });
}
function validBox_(box, personal) {
  if (
    !box ||
    typeof box.iv !== "string" ||
    !/^[A-Za-z0-9+/]{16}$/.test(box.iv) ||
    typeof box.ciphertext !== "string" ||
    box.ciphertext.length < 24 ||
    box.ciphertext.length > 4500000 ||
    /[^A-Za-z0-9+/=]/.test(box.ciphertext)
  )
    return false;
  return (
    !personal ||
    (typeof box.salt === "string" && /^[a-zA-Z0-9+/]{22}==$/.test(box.salt))
  );
}
function readFile_(file) {
  return JSON.parse(DriveApp.getFileById(file).getBlob().getDataAsString());
}
function saveFile_(props, file, box, base, personal) {
  if (!validBox_(box, personal) || !Number.isSafeInteger(base)) return null;
  const old = file ? readFile_(file) : null;
  if (
    base !== (old ? old.version : 0) ||
    (personal && old && old.box.salt !== box.salt)
  )
    return null;
  const value = {
    version: base + 1,
    box: { iv: box.iv, ciphertext: box.ciphertext },
  };
  if (personal) value.box.salt = box.salt;
  const body = JSON.stringify(value);
  if (file) DriveApp.getFileById(file).setContent(body);
  else
    file = DriveApp.getFolderById(props.getProperty("folder"))
      .createFile(token_() + ".json", body)
      .getId();
  return { file, version: value.version };
}
function readBook_(file, version) {
  if (!file) return ok_({ snapshot: null });
  const snapshot = readFile_(file);
  return ok_(snapshot.version === version ? { unchanged: true } : { snapshot });
}
function dispatch_(d, props) {
  if (!props.getProperty("folder")) return fail_("setup");
  const email = address_(d.email);
  if (!email) return fail_("email");
  const id = "u:" + digest_(email);
  const user = load_(props, id);
  if (d.action === "request") return challenge_(props, email, id);
  if (d.action === "verify") return verify_(props, id, d, user);
  if (
    !user ||
    typeof d.token !== "string" ||
    !user.sessions.includes(digest_(d.token))
  )
    return fail_("auth");
  if (d.action === "logout") {
    user.sessions = user.sessions.filter((t) => t !== digest_(d.token));
    write_(props, id, user);
    return ok_();
  }
  if (d.action === "pull") return readBook_(user.file, d.version);
  if (d.action === "push") {
    const saved = saveFile_(props, user.file, d.box, d.version, true);
    if (!saved) return fail_("conflict");
    if (!user.file) {
      user.file = saved.file;
      write_(props, id, user);
    }
    return ok_({ version: saved.version });
  }
  if (!user.file) return fail_("register");
  return pair_(props, d, id, user);
}

// One active pair per account. Only a verified account owning the invited email
// can redeem a matching code. Neither member has access to the other's vault.
function pair_(props, d, id, user) {
  const roomId = user.room || d.room;
  if (!roomId && d.action === "room") return ok_({ room: null });
  if (typeof roomId !== "string" || !/^[a-f0-9-]{36}$/.test(roomId))
    return fail_("room");
  const key = "r:" + roomId;
  let room = load_(props, key);
  const member = room && room.members[id];
  if (d.action === "invite") {
    const target = address_(d.target);
    if (!target) return fail_("email");
    const guestId = "u:" + digest_(target);
    if (id === guestId) return fail_("self");
    const guest = load_(props, guestId);
    if (!guest || !guest.file || guest.room) return fail_("unavailable");
    if (d.room !== roomId || !/^[a-f0-9]{64}$/.test(d.proof))
      return fail_("invite");
    if (room) {
      if (!member || !user.room || Object.keys(room.members).length !== 1)
        return fail_("full");
    } else {
      if (
        user.room ||
        !validBox_(d.wrap, false) ||
        d.wrap.ciphertext.length > 512
      )
        return fail_("room");
      const saved = saveFile_(props, null, d.box, 0, false);
      if (!saved) return fail_("room");
      room = { file: saved.file, members: { [id]: d.wrap } };
      user.room = roomId;
    }
    room.pending = {
      guestId,
      proof: d.proof,
      until: Date.now() + 15 * 60 * 1000,
    };
    props.setProperties({
      [key]: JSON.stringify(room),
      [id]: JSON.stringify(user),
    });
    return ok_({ room: roomId });
  }
  if (d.action === "join") {
    const invitation = room && room.pending;
    if (
      !invitation ||
      invitation.guestId !== id ||
      d.room !== roomId ||
      user.room ||
      invitation.until <= Date.now() ||
      invitation.proof !== d.proof ||
      Object.keys(room.members).length !== 1 ||
      !validBox_(d.wrap, false) ||
      d.wrap.ciphertext.length > 512
    )
      return fail_("invite");
    delete room.pending;
    room.members[id] = d.wrap;
    user.room = roomId;
    props.setProperties({
      [key]: JSON.stringify(room),
      [id]: JSON.stringify(user),
    });
    return ok_({ room: roomId });
  }
  if (!member || user.room !== roomId || (d.room && d.room !== roomId))
    return fail_("room");
  if (d.action === "room") {
    return Object.assign(readBook_(room.file, d.version), {
      room: roomId,
      wrap: member,
      paired: Object.keys(room.members).length === 2,
    });
  }
  if (d.room !== roomId) return fail_("room");
  if (d.action === "sharedWrite") {
    const saved = saveFile_(props, room.file, d.box, d.version, false);
    return saved ? ok_({ version: saved.version }) : fail_("conflict");
  }
  if (d.action === "cancel") {
    delete room.pending;
    write_(props, key, room);
    return ok_();
  }
  if (d.action === "leave") {
    if (Object.keys(room.members).length !== 2) return fail_("last");
    delete room.members[id];
    delete user.room;
    props.setProperties({
      [key]: JSON.stringify(room),
      [id]: JSON.stringify(user),
    });
    return ok_();
  }
  return fail_("action");
}
