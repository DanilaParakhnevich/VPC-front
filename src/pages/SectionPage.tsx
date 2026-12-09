import { Link } from 'react-router-dom';
import { PageHead } from '../components/PageHead';
import { IconPhoto, IconVideo } from '../components/Icons';

interface StubProps {
  title: string;
  description: string;
  icon: typeof IconPhoto;
}

function SectionStub({ title, description, icon: Icon }: StubProps) {
  return (
    <>
      <PageHead eyebrow="Reserved shelf" title={title} />
      <section className="placeholder-panel">
        <span className="placeholder-mark">
          <Icon size={24} />
        </span>
        <p className="muted">{description}</p>
        <Link className="btn" to="/playlists">
          Back to music
        </Link>
      </section>
    </>
  );
}

export function PhotosPage() {
  return (
    <SectionStub
      title="Photos"
      description="Photos will get their own albums and categories here."
      icon={IconPhoto}
    />
  );
}

export function VideosPage() {
  return (
    <SectionStub
      title="Video"
      description="Films, series and custom cuts will live here."
      icon={IconVideo}
    />
  );
}
