import { UK } from './content/uk';

export function App() {
  return (
    <main className="placeholder">
      <h1>{UK.title}</h1>
      <p className="sub">{UK.subtitle}</p>
      <p className="tag">{UK.tagline}</p>
    </main>
  );
}
