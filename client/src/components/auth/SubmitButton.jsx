import { Button, CircularProgress } from '@mui/material';

export default function SubmitButton({ loading = false, idleLabel, loadingLabel, disabled = false }) {
  const isDisabled = disabled || loading;

  return (
    <Button
      type="submit"
      disabled={isDisabled}
      fullWidth
      variant="contained"
      sx={{ height: 44 }}
    >
      {loading && <CircularProgress size={18} color="inherit" sx={{ mr: 1 }} aria-label={loadingLabel} />}
      <span>{loading ? loadingLabel : idleLabel}</span>
    </Button>
  );
}
