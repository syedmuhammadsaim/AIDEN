import { collection, deleteDoc, doc, getDocs, setDoc } from 'firebase/firestore';
import { db } from './firebase';
import { sanitizeConversation } from '../utils/conversations';

function conversationsRef(uid) {
  return collection(db, 'users', uid, 'conversations');
}

export async function fetchCloudConversations(uid) {
  if (!db || !uid) return [];
  const snapshot = await getDocs(conversationsRef(uid));
  const conversations = [];
  snapshot.forEach((item) => {
    const clean = sanitizeConversation({ ...item.data(), id: item.id }, { preserveId: true });
    if (clean) conversations.push(clean);
  });
  return conversations.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
}

export async function saveCloudConversation(uid, conversation) {
  if (!db || !uid || !conversation?.id) return;
  const clean = sanitizeConversation(conversation, { preserveId: true });
  if (!clean) return;
  await setDoc(doc(db, 'users', uid, 'conversations', clean.id), {
    ...clean,
    ownerId: uid,
    syncedAt: Date.now(),
  });
}

export async function deleteCloudConversation(uid, conversationId) {
  if (!db || !uid || !conversationId) return;
  await deleteDoc(doc(db, 'users', uid, 'conversations', conversationId));
}

export async function deleteAllCloudConversations(uid) {
  if (!db || !uid) return;
  const snapshot = await getDocs(conversationsRef(uid));
  await Promise.all(snapshot.docs.map((item) => deleteDoc(item.ref)));
}
