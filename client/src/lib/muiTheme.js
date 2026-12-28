import { createTheme } from '@mui/material/styles';

export const muiTheme = createTheme({
  palette: {
    mode: 'light',
    primary: { main: '#8E2554', dark: '#741B44', contrastText: '#FFFAF0' },
    background: { default: '#F5EEE0', paper: '#FFFAF0' },
    text: { primary: '#1C1512', secondary: '#4A3D35' },
    divider: '#DDD0BA',
  },
  shape: { borderRadius: 14 },
  typography: {
    fontFamily: 'Inter, system-ui, -apple-system, sans-serif',
    h1: { fontFamily: 'Instrument Serif, Georgia, serif', fontWeight: 400 },
    h2: { fontFamily: 'Instrument Serif, Georgia, serif', fontWeight: 400 },
    h3: { fontFamily: 'Instrument Serif, Georgia, serif', fontWeight: 400 },
  },
  components: {
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: { root: { textTransform: 'none', borderRadius: 999, fontWeight: 700 } },
    },
    MuiTextField: { defaultProps: { variant: 'outlined', size: 'small' } },
  },
});
