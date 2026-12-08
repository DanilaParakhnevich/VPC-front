import { Link } from 'react-router-dom';
import { PageHead } from '../components/PageHead';
import { IconPhoto, IconVideo } from '../components/Icons';

interface StubProps {
  eyebrow: string;
  title: string;
  description: string;
  body: string;
  icon: typeof IconPhoto;
}

function SectionStub({ eyebrow, title, description, body, icon: Icon }: StubProps) {
  return (
    <>
      <PageHead eyebrow={eyebrow} title={title} description={description} />
      <section className="placeholder-panel">
        <span className="placeholder-mark">
          <Icon size={24} />
        </span>
        <h2>Not active yet</h2>
        <p>{body}</p>
        <Link className="btn" to="/">
          Back to music
        </Link>
      </section>
    </>
  );
}

export function PhotosPage() {
  return (
    <SectionStub
      eyebrow="Reserved shelf"
      title="Photos"
      description="Stills, albums and their own categories — a separate shelf, kept out of the music section."
      icon={IconPhoto}
      body="Photos will get their own albums and categories here. The music section is untouched; switch sections from the selector whenever you need it."
    />
  );
}

export function VideosPage() {
  return (
    <SectionStub
      eyebrow="Reserved shelf"
      title="Video"
      description="Films, series and custom cuts will live here, away from the records."
      icon={IconVideo}
      body="Video needs its own shelf and its own rules. For now the collection stays focused on music — the selector brings you back in one step."
    />
  );
}
