import 'package:flutter_test/flutter_test.dart';
import 'package:leone_portfolio/features/certificates/certificate_catalog.dart';

void main() {
  group('CertificateCatalog', () {
    testWidgets('loads the verified certificate register from the asset', (
      tester,
    ) async {
      final catalog = await CertificateCatalog.load();

      expect(catalog.certificates, hasLength(16));
      expect(catalog.issuerCount, 3);
      final latest = catalog.certificates.first;
      expect(latest.title, 'AI Agents & Workflows - The Practical Guide');
      expect(latest.completedOn, DateTime(2026, 12, 17));
      expect(
        catalog.groupsByYear.map((group) => group.year),
        orderedEquals([2026, 2024, 2021, 2015]),
      );
      expect(catalog.groupsByYear[0].certificates, hasLength(13));
      expect(catalog.groupsByYear[1].certificates, hasLength(1));
      expect(catalog.groupsByYear[2].certificates, hasLength(1));
      expect(catalog.groupsByYear[3].certificates, hasLength(1));
      expect(
        catalog.technologyTags,
        containsAll(const ['C# / .NET', 'AI', 'Agents', 'Flutter', 'MCP']),
      );
      final cowork = catalog.certificates.singleWhere(
        (certificate) => certificate.id == 'skilljar-sppyd2x5w76x',
      );
      expect(cowork.title, 'Introduction to Claude Cowork');
      expect(cowork.completedOn, DateTime(2026, 7, 20));
      expect(
        cowork.verificationUrl.toString(),
        'https://verify.skilljar.com/c/sppyd2x5w76x',
      );
      final aspNetCertificate = catalog.certificates.singleWhere(
        (certificate) =>
            certificate.id == 'udemy-uc-736004e1-63bd-4360-a1ed-9ee75a55bbad',
      );
      expect(
        aspNetCertificate.title,
        'Build ASP.NET Core Web API - Scratch To Finish (.NET8 API)',
      );
      expect(aspNetCertificate.holder, 'Leone Crespo Daher de Souza');
      expect(aspNetCertificate.completedOn, DateTime(2024, 4, 18));
      expect(
        aspNetCertificate.imageAssetPath,
        'assets/certificates/originals/'
        'udemy-build-asp-net-core-web-api-scratch-to-finish-net8-api.jpg',
      );
      expect(
        aspNetCertificate.technologies,
        orderedEquals(['C# / .NET', 'REST APIs']),
      );
      expect(
        catalog.certificates.map((certificate) => certificate.technologies),
        everyElement(isNotEmpty),
      );
      expect(
        catalog.certificates.map(
          (certificate) => certificate.verificationUrl.scheme,
        ),
        everyElement('https'),
      );
    });

    test('rejects a catalog with an unsupported schema', () {
      expect(
        () => CertificateCatalog.fromJsonString(
          '{"schema_version": 2, "certificates": []}',
        ),
        throwsFormatException,
      );
    });
  });
}
