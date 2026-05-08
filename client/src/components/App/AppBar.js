import React, { useState, useContext } from "react";
import AppBar from "@mui/material/AppBar";
import Toolbar from "@mui/material/Toolbar";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import Box from "@mui/material/Box";
import IconButton from "@mui/material/IconButton";
import Avatar from "@mui/material/Avatar";
import Tooltip from "@mui/material/Tooltip";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import Dialog from "@mui/material/Dialog";
import DialogTitle from "@mui/material/DialogTitle";
import DialogContent from "@mui/material/DialogContent";
import DialogActions from "@mui/material/DialogActions";
import { useNavigate } from "react-router-dom";
import { FirebaseContext } from "../Firebase";

// MyAppBar component that is shown on all pages except login/signup
// accepts userRole prop from index.js to conditionally show role-specific navigation
function MyAppBar({ userRole = "student" }) {

    // for navigation between pages
    const navigate = useNavigate();
    const firebase = useContext(FirebaseContext);

    // derive boolean flags from userRole
    const isAdmin = userRole === "admin";
    const isOrganizer = userRole === "organizer";
    const isStudent = userRole === "student";

    // stores which element the dropdown is attached to
    const [dropdown, setDropdown] = useState(null);

    // if dropdown exists than the menu is open
    const open = Boolean(dropdown);
    // get the currently signed-in Firebase user
    const currentUser = firebase?.auth?.currentUser;

    // state for delete account confirmation dialog
    const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
    // flag to prevent interaction during account deletion process
    const [deletingAccount, setDeletingAccount] = useState(false);

    // when clicking avatar, open the account dropdown menu
    const handleOpenMenu = (event) => {
        setDropdown(event.currentTarget);
    };

    // close dropdown
    const handleCloseMenu = () => {
        setDropdown(null);
    };

    // opens the delete account confirmation dialog
    const handleOpenDeleteDialog = () => {
        handleCloseMenu();
        setDeleteDialogOpen(true);
    };

    // closes the delete account confirmation dialog
    // prevents closing while deletion is in progress
    const handleCloseDeleteDialog = () => {
        if (!deletingAccount) {
            setDeleteDialogOpen(false);
        }
    };

    // logout handler — signs out and redirects to login page
    const handleLogout = async () => {
        handleCloseMenu();
        try {
            await firebase.doSignOut();
            navigate("/");
        } catch (err) {
            console.error("Logout error:", err);
        }
    };

    // handles the complete account deletion process
    // deletes user data from database via API
    // deletes Firebase authentication user
    // clears local storage
    // redirects to home page
    const handleDeleteAccount = async () => {
        // ensure user is signed in before attempting deletion
        if (!currentUser?.email) {
            window.alert("No signed-in account was found.");
            return;
        }

        setDeletingAccount(true);
        const email = currentUser.email;

        try {
            // step 1: Delete user data from the database
            const response = await fetch("/api/users", {
                method: "DELETE",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email })
            });

            const data = await response.json();
            if (!response.ok) {
                throw new Error(data.error || "Failed to delete account");
            }

            // step 2: Delete the Firebase authentication user
            await firebase.doDeleteCurrentUser();

            // step 3: Clear user-specific data from local storage
            localStorage.removeItem(`preferences_${email}`);
            localStorage.removeItem(`registeredEvents_${email}`);

            // step 4: Close dialog and redirect to home page
            setDeleteDialogOpen(false);
            navigate("/", { replace: true });
        } catch (err) {
            console.error("Delete account error:", err);
            // handle Firebase's "requires recent login" error
            if (err?.code === "auth/requires-recent-login") {
                window.alert("For security, please sign out, sign in again, and retry account deletion.");
            } else {
                window.alert("Could not delete your account. Please try again.");
            }
        } finally {
            // always reset the deleting flag
            setDeletingAccount(false);
        }
    };

    // render the AppBar with title, navigation buttons, and account menu
    return (
        <AppBar position="static" elevation={1}>
            <Toolbar sx={{ justifyContent: "space-between" }}>
                <Typography variant="h6" sx={{ fontWeight: 600 }}>
                    WR Pulse
                </Typography>

                <Box sx={{ display: "flex", gap: 2, alignItems: "center" }}>
                    {/* navigation buttons */}
                    <Button color="inherit" onClick={() => navigate("/events")}>
                        Events
                    </Button>
                    <Button color="inherit" onClick={() => navigate("/calendar")}>
                        Calendar
                    </Button>
                    <Button color="inherit" onClick={() => navigate("/dashboard")}>
                        Dashboard
                    </Button>
                    <Button color="inherit" onClick={() => navigate("/bookmarks")}>
                        Bookmarks
                    </Button>
                    <Button color="inherit" onClick={() => navigate("/followed-organizers")}>
                        Followed Organizers
                    </Button>

                    {isOrganizer && (
                        <>
                            <Button color="inherit" onClick={() => navigate("/submit-event")}>
                                Submit Event
                            </Button>
                            <Button color="inherit" onClick={() => navigate("/my-events")}>
                                My Events
                            </Button>
                        </>
                    )}

                    {isStudent && (
                        <Button color="inherit" onClick={() => navigate("/request-verification")}>
                            Request Verification
                        </Button>
                    )}

                    {/* only admins can navigate to the reported-events moderation panel from the nav */}
                    {isAdmin && (
                        <>
                            <Button color="inherit" onClick={() => navigate("/reported-events")}>
                                Reported Events
                            </Button>
                            <Button color="inherit" onClick={() => navigate("/pending-events-moderation")}>
                                Moderation
                            </Button>
                        </>
                    )}

                    {/* account avatar button — opens dropdown on click */}
                    <Tooltip title="Account">
                        <IconButton onClick={handleOpenMenu}>
                            <Avatar sx={{ width: 34, height: 34 }} />
                        </IconButton>
                    </Tooltip>

                    {/* dropdown menu anchored to the avatar button */}
                    <Menu
                        anchorEl={dropdown}
                        open={open}
                        onClose={handleCloseMenu}
                        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
                        transformOrigin={{ vertical: "top", horizontal: "right" }}
                    >
                        {/* log out and redirect to login page */}
                        <MenuItem onClick={handleLogout}>
                            Log Out
                        </MenuItem>
                        {/* delete Account menu item in red to indicate destructive action */}
                        <MenuItem onClick={handleOpenDeleteDialog} sx={{ color: "error.main" }}>
                            Delete Account
                        </MenuItem>
                    </Menu>
                </Box>
            </Toolbar>

            {/* confirmation dialog for account deletion */}
            <Dialog open={deleteDialogOpen} onClose={handleCloseDeleteDialog}>
                <DialogTitle>Delete Account?</DialogTitle>
                <DialogContent>
                    <Typography variant="body2" color="text.secondary">
                        This action is permanent. Your account and all associated data will be removed.
                    </Typography>
                </DialogContent>
                <DialogActions>
                    {/* cancel button - disabled during deletion */}
                    <Button onClick={handleCloseDeleteDialog} disabled={deletingAccount}>
                        Cancel
                    </Button>
                    {/* confirm delete button - red to indicate destructive action */}
                    <Button color="error" variant="contained" onClick={handleDeleteAccount} disabled={deletingAccount}>
                        {deletingAccount ? "Deleting..." : "Delete Account"}
                    </Button>
                </DialogActions>
            </Dialog>
        </AppBar>
    );
}

export default MyAppBar;