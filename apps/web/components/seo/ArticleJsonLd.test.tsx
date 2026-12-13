// @vitest-environment jsdom
/**
 * ArticleJsonLd 컴포넌트 테스트 — SPEC-SEO-001 REQ-SEO-005
 */
import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ArticleJsonLd } from './ArticleJsonLd';

describe('ArticleJsonLd', () => {
  it('JSON-LD 스크립트를 렌더링한다', () => {
    const document = {
      title: '테스트 게시물',
      content: '본문 내용',
      regdate: new Date('2024-01-01T10:00:00Z'),
      lastUpdate: new Date('2024-01-02T11:00:00Z'),
      nickName: 'testuser',
    };
    const siteConfig = {
      title: 'Test Site',
      url: 'https://example.com',
    };

    const { container } = render(
      <ArticleJsonLd document={document} siteConfig={siteConfig} />,
    );

    const script = container.querySelector('script[type="application/ld+json"]');
    expect(script).toBeTruthy();

    const jsonLd = JSON.parse(script!.textContent || '{}');
    expect(jsonLd['@context']).toBe('https://schema.org');
    expect(jsonLd['@type']).toBe('Article');
    expect(jsonLd.headline).toBe('테스트 게시물');
    expect(jsonLd.datePublished).toBe('2024-01-01T10:00:00.000Z');
    expect(jsonLd.dateModified).toBe('2024-01-02T11:00:00.000Z');
    expect(jsonLd.author).toEqual({
      '@type': 'Person',
      name: 'testuser',
    });
    expect(jsonLd.publisher).toEqual({
      '@type': 'Organization',
      name: 'Test Site',
    });
  });

  it('게시물 내용의 첫 160자를 description으로 사용한다', () => {
    const longContent = 'A'.repeat(200);
    const document = {
      title: '테스트',
      content: longContent,
      regdate: new Date('2024-01-01T10:00:00Z'),
      lastUpdate: new Date('2024-01-02T11:00:00Z'),
      nickName: 'testuser',
    };
    const siteConfig = {
      title: 'Test Site',
      url: 'https://example.com',
    };

    const { container } = render(
      <ArticleJsonLd document={document} siteConfig={siteConfig} />,
    );

    const script = container.querySelector('script[type="application/ld+json"]');
    const jsonLd = JSON.parse(script!.textContent || '{}');

    expect(jsonLd.description.length).toBeLessThanOrEqual(160);
    expect(jsonLd.description).toBe(longContent.slice(0, 160));
  });

  it('닉네임이 없으면 게스트로 처리한다', () => {
    const document = {
      title: '테스트',
      content: '내용',
      regdate: new Date('2024-01-01T10:00:00Z'),
      lastUpdate: new Date('2024-01-02T11:00:00Z'),
      nickName: null,
    };
    const siteConfig = {
      title: 'Test Site',
      url: 'https://example.com',
    };

    const { container } = render(
      <ArticleJsonLd document={document} siteConfig={siteConfig} />,
    );

    const script = container.querySelector('script[type="application/ld+json"]');
    const jsonLd = JSON.parse(script!.textContent || '{}');

    expect(jsonLd.author).toEqual({
      '@type': 'Person',
      name: 'Guest',
    });
  });
});

// 저장형 XSS 방지: 사용자 입력의 </script> 가 JSON-LD 스크립트 태그를 닫으면 안 된다.
// 클라이언트 DOM 렌더는 HTML 파싱을 거치지 않으므로 서버 직렬화 결과를 검사한다.
describe('ArticleJsonLd 서버 렌더 이스케이프', () => {
  const attack = '</script><script>alert(1)</script>';

  const renderServerHtml = (
    override: Partial<{ title: string; content: string; nickName: string }>,
  ) =>
    renderToStaticMarkup(
      <ArticleJsonLd
        document={{
          title: '테스트',
          content: '내용',
          regdate: new Date('2024-01-01T10:00:00Z'),
          lastUpdate: new Date('2024-01-02T11:00:00Z'),
          nickName: 'testuser',
          ...override,
        }}
        siteConfig={{ title: 'Test Site', url: 'https://example.com' }}
      />,
    );

  it.each([
    ['제목', { title: attack }],
    ['닉네임', { nickName: attack }],
    ['본문', { content: attack }],
  ])('%s의 </script> 가 스크립트 태그를 닫지 못한다', (_field, override) => {
    const html = renderServerHtml(override);

    // 컴포넌트가 만든 여는 태그와 닫는 태그만 있어야 한다.
    expect(html.match(/<\/?script/gi)).toEqual(['<script', '</script']);
  });

  it('HTML 파싱 후 JSON-LD 를 읽으면 원래 값이 그대로 나온다', () => {
    const html = renderServerHtml({
      title: attack,
      nickName: attack,
      content: attack,
    });

    const parsed = new DOMParser().parseFromString(html, 'text/html');
    const script = parsed.querySelector('script[type="application/ld+json"]');
    const jsonLd = JSON.parse(script!.textContent || '{}');

    expect(jsonLd.headline).toBe(attack);
    expect(jsonLd.author.name).toBe(attack);
    expect(jsonLd.description).toBe(attack);
  });
});
