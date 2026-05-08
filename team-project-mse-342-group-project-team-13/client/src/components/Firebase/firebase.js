import { initializeApp } from 'firebase/app';
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  GoogleAuthProvider,
  signOut,
  deleteUser,
  sendPasswordResetEmail,
  updatePassword,
} from 'firebase/auth';


// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyCF-Gzx_cH0WWgWvbugiPD4r59lgRDc2NM",
  authDomain: "mse342-wrpulse.firebaseapp.com",
  projectId: "mse342-wrpulse",
  storageBucket: "mse342-wrpulse.firebasestorage.app",
  messagingSenderId: "578958530974",
  appId: "1:578958530974:web:5d10fe3dfaba64374e1e8f"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

class Firebase {
  constructor() {
    this.auth = getAuth(app);
    this.googleProvider = new GoogleAuthProvider();
  }

  // *** Auth API ***

  doCreateUserWithEmailAndPassword = (email, password) =>
    createUserWithEmailAndPassword(this.auth, email, password);

  doSignInWithEmailAndPassword = (email, password) =>
    signInWithEmailAndPassword(this.auth, email, password);

  doSignInWithGoogle = () =>
    signInWithPopup(this.auth, this.googleProvider);

  doSignOut = () => signOut(this.auth);

  // deletes the currently authenticated Firebase user account
  // this removes the user from Firebase Authentication but does not delete
  // the user record from the database (that is handled by the DELETE /api/users endpoint)
  // may throw error code "auth/requires-recent-login" if user needs to authenticate recently
  doDeleteCurrentUser = () => {
    if (!this.auth.currentUser) {
      return Promise.reject(new Error('No user is signed in.'));
    }
    return deleteUser(this.auth.currentUser);
  };

  doPasswordReset = email => 
    sendPasswordResetEmail(this.auth, email);

  doPasswordUpdate = password =>
    updatePassword(this.auth.currentUser, password);

  // Function to get ID Token of the currently signed-in user
  doGetIdToken = () => {
    return new Promise((resolve, reject) => {
      const user = this.auth.currentUser;

      if (user) {
        user
          .getIdToken()
          .then(token => {
            resolve(token);
          })
          .catch(error => {
            reject(error);
          });
      } else {
        reject(new Error('No user is signed in.'));
      }
    });
  };
}

export default Firebase;