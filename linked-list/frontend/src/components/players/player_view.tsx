'use client';

import type { ReactNode } from 'react';
import { Row } from '@/components/common/row';
import Link from 'next/link';
import { Marquee } from '@/components/common/marquee';
import { Avatar } from '@/components/common/avatar';
import { DataTable, type Column } from '@/components/common/data_table';
import { DefinitionList } from '@/components/common/definition_list';
import { EmptyState } from '@/components/common/empty_state';
import { JerseyBadge } from '@/components/common/jersey_badge';
import { SectionHead } from '@/components/common/section_head';
import { StatusTag, Tag } from '@/components/common/tag';
import { format_date, format_unit, full_name, text_or_dash } from '@/shared/utils/format';
import { label_of } from '@/shared/utils/format_text';
import type { PlayerDetail, PlayerHistoryApplication, PlayerHistoryRoster } from '@/types/api';

const roster_columns: Column<PlayerHistoryRoster>[] = [
  { key: 'team', header: 'Team', max_width: '16rem', render: (row) => <Link href={`/teams/${row.team_id}`} className="truncate">{row.team_name}</Link>, title: (row) => row.team_name },
  { key: 'season', header: 'Season', render: (row) => row.season },
  { key: 'position', header: 'Position', render: (row) => row.position_name },
  { key: 'jersey', header: 'Jersey', render: (row) => <JerseyBadge number={row.jersey_number} /> },
  { key: 'status', header: 'Status', render: (row) => (row.left_at ? <Tag tone="neutral" icon="log_out">Left</Tag> : <StatusTag status={row.status} />) },
  { key: 'joined', header: 'Joined', render: (row) => format_date(row.joined_at) },
  { key: 'left', header: 'Left', render: (row) => format_date(row.left_at) },
];

const application_columns: Column<PlayerHistoryApplication>[] = [
  { key: 'team', header: 'Team', max_width: '16rem', render: (row) => <Link href={`/teams/${row.team_id}`} className="truncate">{row.team_name}</Link>, title: (row) => row.team_name },
  { key: 'sport', header: 'Sport', render: (row) => row.sport_name },
  { key: 'submitted', header: 'Submitted', render: (row) => format_date(row.created_at) },
  { key: 'status', header: 'Status', render: (row) => <StatusTag status={row.status} /> },
  { key: 'note', header: 'Review Note', max_width: '18rem', align: 'left', render: (row) => <span className="truncate">{text_or_dash(row.review_note)}</span>, title: (row) => row.review_note ?? '' },
];

export function PlayerView({ player, show_history = true, photo_slot }: { player: PlayerDetail; show_history?: boolean; photo_slot?: ReactNode }) {
  const name = full_name(player.first_name, player.last_name, player.middle_name);
  const address = [player.address_line, player.city, player.province, player.postal_code, player.country].filter(Boolean).join(', ');
  return (
    <div className="profile_layout">
      <aside className="profile_side">
        <section className="card profile_identity" aria-label="Player summary">
          {photo_slot ?? <Avatar name={name} src={player.photo_url} size="xl" />}
          <h2><Marquee>{name}</Marquee></h2>
          <p><Marquee>{player.email}</Marquee></p>
          <Tag tone="accent" icon="user">{player.age !== null ? `${player.age} years` : 'Age unknown'}</Tag>
        </section>
        <section className="card">
          <SectionHead title="Sports Profile" />
          <DefinitionList
            items={[
              { label: 'Preferred Sport', value: text_or_dash(player.preferred_sport_name) },
              { label: 'Preferred Position', value: text_or_dash(player.preferred_position_name) },
              { label: 'Preferred Jersey', value: text_or_dash(player.preferred_jersey_number) },
            ]}
          />
        </section>
      </aside>

      <div className="stack">
        <Row justify="evenly" wrap className="detail_grid">
          <section className="card">
            <SectionHead title="Personal Details" />
            <DefinitionList
              items={[
                { label: 'Full Name', value: name },
                { label: 'Birth Date', value: format_date(player.birth_date) },
                { label: 'Sex', value: label_of(player.sex) },
                { label: 'Nationality', value: text_or_dash(player.nationality) },
                { label: 'School', value: text_or_dash(player.school) },
                { label: 'Year Level', value: text_or_dash(player.year_level) },
              ]}
            />
          </section>
          <section className="card">
            <SectionHead title="Contact" />
            <DefinitionList
              items={[
                { label: 'Phone', value: text_or_dash(player.phone) },
                { label: 'Email', value: text_or_dash(player.email) },
                { label: 'Address', value: text_or_dash(address) },
              ]}
            />
          </section>
          <section className="card">
            <SectionHead title="Physical And Medical" />
            <DefinitionList
              items={[
                { label: 'Height', value: format_unit(player.height_cm, 'cm') },
                { label: 'Weight', value: format_unit(player.weight_kg, 'kg') },
                { label: 'Dominant Hand', value: player.dominant_hand ? label_of(player.dominant_hand) : '-' },
                { label: 'Blood Type', value: text_or_dash(player.blood_type) },
                { label: 'Medical Conditions', value: text_or_dash(player.medical_conditions) },
                { label: 'Allergies', value: text_or_dash(player.allergies) },
              ]}
            />
          </section>
          <section className="card">
            <SectionHead title="Emergency Contact" />
            <DefinitionList
              items={[
                { label: 'Name', value: text_or_dash(player.emergency_contact_name) },
                { label: 'Relationship', value: text_or_dash(player.emergency_contact_relationship) },
                { label: 'Phone', value: text_or_dash(player.emergency_contact_phone) },
                { label: 'Guardian', value: text_or_dash(player.guardian_name) },
                { label: 'Guardian Phone', value: text_or_dash(player.guardian_phone) },
              ]}
            />
          </section>
        </Row>

        <section className="card">
          <SectionHead title="Experience And Achievements" />
          <DefinitionList
            items={[
              { label: 'Experience', value: text_or_dash(player.experience) },
              { label: 'Achievements', value: text_or_dash(player.achievements) },
              { label: 'Registered', value: format_date(player.created_at) },
              { label: 'Waiver Accepted', value: format_date(player.waiver_accepted_at) },
            ]}
          />
        </section>

        {show_history ? (
          <>
            <section className="stack_sm">
              <SectionHead title="Team History" />
              {player.roster?.length ? (
                <DataTable columns={roster_columns} rows={player.roster} row_key={(row) => row.id} label="Team history" min_width="46rem" />
              ) : (
                <EmptyState icon="team" title="No Teams Yet" body="This player has not joined a roster." />
              )}
            </section>
            <section className="stack_sm">
              <SectionHead title="Applications" />
              {player.applications?.length ? (
                <DataTable columns={application_columns} rows={player.applications} row_key={(row) => row.id} label="Applications" min_width="42rem" />
              ) : (
                <EmptyState icon="clipboard" title="No Applications" body="This player has not applied to a team." />
              )}
            </section>
          </>
        ) : null}
      </div>
    </div>
  );
}
