export default function FormNotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <div className="text-center space-y-3 max-w-md">
        <h1 className="text-2xl font-bold text-foreground">Form Not Available</h1>
        <p className="text-muted-foreground text-sm">This form is either not published or does not exist.</p>
      </div>
    </div>
  )
}
