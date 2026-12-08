// Pacote local do SDK usado só nos testes (gstatic.com não é acessível no ambiente de teste).
export { initializeApp } from 'firebase/app';
export { getAuth, GoogleAuthProvider, signInWithPopup, signInWithCredential, signOut, onAuthStateChanged, connectAuthEmulator } from 'firebase/auth';
export { getFirestore, initializeFirestore, persistentLocalCache, persistentMultipleTabManager, memoryLocalCache, terminate, clearIndexedDbPersistence, connectFirestoreEmulator, doc, collection, getDoc, setDoc, updateDoc, deleteDoc, onSnapshot, runTransaction, serverTimestamp, writeBatch, query, orderBy, limit } from 'firebase/firestore';
