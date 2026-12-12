import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function LegalSection({
  id,
  title,
  children,
}: {
  /** Anchor for deep links, e.g. /datenschutz#nutzung */
  id?: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <Card id={id} className="scroll-mt-20">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3 text-sm text-muted">
        {children}
      </CardContent>
    </Card>
  );
}
