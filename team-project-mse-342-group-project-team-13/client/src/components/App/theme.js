import { createTheme } from "@mui/material/styles";

const lightTheme = createTheme({
  palette: {
    mode: "light",
    background: {
      default: "#f7f4f2",
      paper: "#ffffff",
    },
    primary: {
      main: "#d4756b",
      light: "#e8a89f",
      dark: "#a54e46",
      contrastText: "#ffffff",
    },
    secondary: {
      main: "#6b7fa3",
      light: "#9aafd4",
      dark: "#445275",
      contrastText: "#ffffff",
    },
    success: {
      main: "#5a9e7c",
      light: "#8fcaaa",
      dark: "#3a7559",
    },
    text: {
      primary: "#1e1a18",
      secondary: "#6b5e58",
      disabled: "#b0a49f",
    },
    divider: "#e8e0dc",
  },
  typography: {
    fontFamily: "'DM Sans', 'Helvetica Neue', Arial, sans-serif",
    h3: {
      fontWeight: 800,
      letterSpacing: "-0.03em",
    },
    h5: {
      fontWeight: 700,
      letterSpacing: "-0.02em",
    },
    h6: {
      fontWeight: 700,
      letterSpacing: "-0.01em",
    },
    button: {
      fontWeight: 600,
      letterSpacing: "0.01em",
    },
  },
  shape: {
    borderRadius: 10,
  },
  components: {
    MuiButton: {
      styleOverrides: {
        root: {
          borderRadius: 20,
          textTransform: "none",
          boxShadow: "none",
          "&:hover": {
            boxShadow: "none",
          },
        },
        containedPrimary: {
          backgroundColor: "#d4756b",
          "&:hover": {
            backgroundColor: "#a54e46",
          },
        },
        outlinedPrimary: {
          borderColor: "#d4756b",
          color: "#d4756b",
          "&:hover": {
            backgroundColor: "#fdf0ee",
            borderColor: "#a54e46",
          },
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: {
          backgroundImage: "none",
        },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: {
          borderRadius: 6,
          fontWeight: 600,
          fontSize: "0.7rem",
        },
      },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          borderRadius: 10,
        },
      },
    },
    MuiSelect: {
      styleOverrides: {
        root: {
          borderRadius: 10,
        },
      },
    },
  },
});

export default lightTheme;