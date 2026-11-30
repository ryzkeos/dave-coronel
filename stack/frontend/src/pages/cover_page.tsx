import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { CoverCanvas } from '../components/cover_canvas';
import { SearchIcon } from '../components/icons';
import { Row } from '../components/row';
import { use_document_title } from '../hooks/use_document_title';
import { api } from '../lib/api';
import { format_units, plural } from '../lib/format';
import { format_text } from '../lib/text_case';

const levels = [
  { name: 'Programs', note: 'Pick a degree' },
  { name: 'Year Levels', note: 'Pick a year' },
  { name: 'Semesters', note: 'Pick a term' },
  { name: 'Courses', note: 'See the list' },
  { name: 'Course Info', note: 'Read the details' },
];

export function CoverPage() {
  const navigate = useNavigate();
  const [query, set_query] = useState('');
  const [stats, set_stats] = useState<{ programs: number; courses: number; units: number } | null>(null);
  use_document_title(null);

  useEffect(() => {
    let is_current = true;
    api
      .list_programs()
      .then((programs) => {
        if (!is_current) return;
        set_stats({
          programs: programs.length,
          courses: programs.reduce((sum, program) => sum + program.course_count, 0),
          units: programs.reduce((sum, program) => sum + program.total_units, 0),
        });
      })
      .catch(() => undefined);
    return () => {
      is_current = false;
    };
  }, []);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = query.trim();
    navigate(trimmed.length >= 2 ? `/search?q=${encodeURIComponent(trimmed)}` : '/browse');
  };

  return (
    <main className="cover_page">
      <CoverCanvas />
      <div className="cover_content">
        <p className="cover_eyebrow">PLV · College of Engineering and Information Technology</p>
        <h1 className="cover_title">Course Atlas</h1>
        <p className="cover_tagline">{format_text('Find every PLV CEIT course by program, year and semester.')}</p>

        <form className="cover_search" role="search" onSubmit={submit}>
          <SearchIcon className="cover_search_icon" />
          <input type="search" value={query} onChange={(event) => set_query(event.target.value)} placeholder="Search a course code or title" aria-label="Search courses" maxLength={100} />
          <button type="submit" className="button button_primary">
            Search
          </button>
        </form>

        <Row justify="center" wrap className="cover_actions">
          <button type="button" className="button button_large" onClick={() => navigate('/browse')}>
            Browse Programs
          </button>
        </Row>

        <ol className="cover_levels" aria-label="How the information is organized">
          {levels.map((level, index) => (
            <li key={level.name} className="cover_level">
              <span className="cover_level_number">{index + 1}</span>
              <span className="cover_level_name">{level.name}</span>
              <span className="cover_level_note">{level.note}</span>
            </li>
          ))}
        </ol>

        {stats && (
          <Row justify="center" wrap className="cover_stats" aria-label="Catalog totals">
            <span className="cover_stat">
              <strong>{stats.programs}</strong> {plural(stats.programs, 'program').replace(/^\d+ /, '')}
            </span>
            <span className="cover_stat">
              <strong>{stats.courses}</strong> {plural(stats.courses, 'course').replace(/^\d+ /, '')}
            </span>
            <span className="cover_stat">
              <strong>{format_units(stats.units)}</strong> units
            </span>
          </Row>
        )}
      </div>
    </main>
  );
}
