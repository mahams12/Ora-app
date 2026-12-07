import '../repositories/auth_repository.dart';

/// D-02 vendor application (`POST /v1/vendors/onboarding`) — creates the
/// `vendors/{uid}_{kind}` doc with status 'pending'. Access to the vendor
/// dashboard unlocks only after an admin approves it (vendorRoles in /me).
class SubmitVendorOnboardingUseCase {
  const SubmitVendorOnboardingUseCase(this._repository);

  final AuthRepository _repository;

  Future<void> call({required Map<String, dynamic> body}) =>
      _repository.submitVendorOnboarding(body: body);
}
